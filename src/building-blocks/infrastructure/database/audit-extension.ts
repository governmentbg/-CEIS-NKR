import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import { Prisma } from "@/generated/prisma/client";
import { createUuid } from "../../domain/ids";

import { auditActorContext } from "./audit-actor-context";
import { getCurrentTransaction } from "./transaction-context";

const excludedAuditEntities = new Set([
    "AuditEntry",
    "ApplicationLogEntry",
    "Session",
    "Account",
    "Verification",
]);
const sensitivePropertyNameParts = [
    "password",
    "token",
    "secret",
    "privatekey",
    "certificate",
    "hash",
];

type AuditAction = "INSERT" | "UPDATE" | "DELETE";

type AuditJsonValue =
    | string
    | number
    | boolean
    | null
    | AuditJsonValue[]
    | { [key: string]: AuditJsonValue };

type AuditChange = {
    property: string;
    previousValue: AuditJsonValue;
    newValue: AuditJsonValue;
};

type WriteOperationArgs = {
    data?: Record<string, unknown>;
    create?: Record<string, unknown>;
    where?: Record<string, unknown>;
};

type BulkWriteOperationArgs = {
    data?: Record<string, unknown> | Record<string, unknown>[];
    where?: Record<string, unknown>;
    limit?: number;
    select?: Record<string, unknown>;
    omit?: Record<string, unknown>;
    include?: Record<string, unknown>;
};

type ModelRecord = Record<string, unknown>;

type Delegate = {
    findUnique(args: {
        where: Record<string, unknown>;
    }): Promise<ModelRecord | null>;
    findMany(args: {
        where?: Record<string, unknown>;
        take?: number;
        select?: Record<string, unknown>;
        omit?: Record<string, unknown>;
        include?: Record<string, unknown>;
    }): Promise<ModelRecord[]>;
    updateManyAndReturn(args: {
        data?: BulkWriteOperationArgs["data"];
        where: Record<string, unknown>;
    }): Promise<ModelRecord[]>;
};

type AuditEntryData = {
    id: string;
    action: AuditAction;
    entityName: string;
    entityId: string;
    executedByUserId: string;
    changes: AuditChange[];
};

type AuditClient = {
    auditEntry: {
        create(args: { data: AuditEntryData }): Promise<unknown>;
        createMany(args: { data: AuditEntryData[] }): Promise<unknown>;
    };
} & Record<string, unknown>;

type Query = (args: unknown) => Promise<unknown>;

type AuditedWrite = {
    client: AuditClient;
    delegate: Delegate;
    model: string;
    operation: string;
    args: unknown;
    query: Query;
};

type EntityAudit = {
    action: AuditAction;
    record: ModelRecord;
    changes: AuditChange[];
};

const auditBypass = new AsyncLocalStorage<true>();

const auditHandlersByOperation = new Map<
    string,
    (write: AuditedWrite) => Promise<unknown>
>([
    ["create", auditSingleEntityWrite],
    ["update", auditSingleEntityWrite],
    ["delete", auditSingleEntityWrite],
    ["upsert", auditSingleEntityWrite],
    ["createMany", auditBulkCreate],
    ["createManyAndReturn", auditBulkCreate],
    ["updateMany", auditBulkUpdate],
    ["updateManyAndReturn", auditBulkUpdate],
    ["deleteMany", auditBulkDelete],
]);

export function createAuditExtension(baseClient: unknown) {
    return Prisma.defineExtension({
        name: "audit",
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    const auditWrite = auditHandlersByOperation.get(operation);

                    if (
                        !auditWrite ||
                        !model ||
                        excludedAuditEntities.has(model) ||
                        auditBypass.getStore()
                    ) {
                        return query(args);
                    }

                    const client = (getCurrentTransaction() ??
                        baseClient) as AuditClient;

                    return auditWrite({
                        client,
                        delegate: getEntityDelegate(client, model),
                        model,
                        operation,
                        args,
                        query: query as Query,
                    });
                },
            },
        },
    });
}

async function auditSingleEntityWrite(write: AuditedWrite): Promise<unknown> {
    const writeArgs = write.args as WriteOperationArgs;
    const previousRecord = await getPreviousRecord(
        write.delegate,
        write.operation,
        writeArgs,
    );

    const result = (await write.query(write.args)) as ModelRecord;
    const action = getAuditAction(write.operation, previousRecord);
    const newRecord = await getNewRecord(
        write.delegate,
        action,
        writeArgs,
        previousRecord,
        result,
    );
    const changes = getAuditChanges(action, previousRecord, newRecord);

    const executedByUserId =
        await auditActorContext.getCurrentAuditActorUserIdOrDefault();

    await write.client.auditEntry.create({
        data: {
            id: createUuid(),
            action,
            entityName: write.model,
            entityId: getEntityId(previousRecord, newRecord, result),
            executedByUserId,
            changes,
        },
    });

    return result;
}

async function auditBulkCreate(write: AuditedWrite): Promise<unknown> {
    const writeArgs = write.args as BulkWriteOperationArgs;
    const entityIds = getCreatedEntityIds(write, writeArgs.data);

    const result = await write.query(write.args);
    const newRecords = await write.delegate.findMany({
        where: { id: { in: entityIds } },
    });

    await writeEntityAudits(
        write,
        newRecords.map((record) => ({
            action: "INSERT",
            record,
            changes: getAuditChanges("INSERT", null, record),
        })),
    );

    return result;
}

async function auditBulkUpdate(write: AuditedWrite): Promise<unknown> {
    const writeArgs = write.args as BulkWriteOperationArgs;
    const previousRecords = await findBulkTargets(write.delegate, writeArgs);
    const { where } = narrowToEntityIds(
        writeArgs,
        previousRecords.map((record) => record.id),
    );

    const updatedRecords = await updateWithoutAudit(write.delegate, {
        data: writeArgs.data,
        where,
    });
    const previousRecordsById = new Map(
        previousRecords.map((record) => [record.id, record]),
    );

    await writeEntityAudits(
        write,
        updatedRecords.map((record) => ({
            action: "UPDATE",
            record,
            changes: getAuditChanges(
                "UPDATE",
                previousRecordsById.get(record.id) ?? null,
                record,
            ),
        })),
    );

    if (write.operation === "updateMany") {
        return { count: updatedRecords.length };
    }

    return write.delegate.findMany({
        where: { id: { in: updatedRecords.map((record) => record.id) } },
        select: writeArgs.select,
        omit: writeArgs.omit,
        include: writeArgs.include,
    });
}

// updateMany reports only a count, so the rows it actually changed come from
// updateManyAndReturn instead. Inside a transaction the delegate belongs to
// the extended client, so the nested call must skip this extension or the same
// rows would be audited twice.
function updateWithoutAudit(
    delegate: Delegate,
    args: Parameters<Delegate["updateManyAndReturn"]>[0],
): Promise<ModelRecord[]> {
    return auditBypass.run(
        true,
        async () => await delegate.updateManyAndReturn(args),
    );
}

async function auditBulkDelete(write: AuditedWrite): Promise<unknown> {
    const writeArgs = write.args as BulkWriteOperationArgs;
    const previousRecords = await findBulkTargets(write.delegate, writeArgs);
    const entityIds = previousRecords.map((record) => record.id);

    const result = await write.query(narrowToEntityIds(writeArgs, entityIds));
    const remainingRecords = await write.delegate.findMany({
        where: { id: { in: entityIds } },
        select: { id: true },
    });
    const remainingIds = new Set(remainingRecords.map((record) => record.id));

    await writeEntityAudits(
        write,
        previousRecords
            .filter((record) => !remainingIds.has(record.id))
            .map((record) => ({
                action: "DELETE",
                record,
                changes: getAuditChanges("DELETE", null, record),
            })),
    );

    return result;
}

function findBulkTargets(
    delegate: Delegate,
    args: BulkWriteOperationArgs,
): Promise<ModelRecord[]> {
    return delegate.findMany({ where: args.where, take: args.limit });
}

// The write is restricted to the rows read beforehand so a row that starts
// matching the filter concurrently cannot be changed without being audited.
function narrowToEntityIds(
    args: BulkWriteOperationArgs,
    entityIds: unknown[],
): BulkWriteOperationArgs & { where: Record<string, unknown> } {
    return {
        ...args,
        where: { AND: [args.where ?? {}, { id: { in: entityIds } }] },
    };
}

function getCreatedEntityIds(
    write: AuditedWrite,
    data: BulkWriteOperationArgs["data"],
): unknown[] {
    return toRows(data).map((row) => {
        if (row.id === undefined || row.id === null) {
            throw new Error(
                `Cannot audit ${write.model}.${write.operation} rows without an explicit id.`,
            );
        }

        return row.id;
    });
}

function toRows(
    data: BulkWriteOperationArgs["data"],
): Record<string, unknown>[] {
    if (!data) {
        return [];
    }

    return Array.isArray(data) ? data : [data];
}

async function writeEntityAudits(
    write: AuditedWrite,
    entityAudits: EntityAudit[],
): Promise<void> {
    if (entityAudits.length === 0) {
        return;
    }

    const executedByUserId =
        await auditActorContext.getCurrentAuditActorUserIdOrDefault();

    await write.client.auditEntry.createMany({
        data: entityAudits.map(({ action, record, changes }) => ({
            id: createUuid(),
            action,
            entityName: write.model,
            entityId: getEntityId(null, record, record),
            executedByUserId,
            changes,
        })),
    });
}

function getEntityDelegate(client: AuditClient, model: string): Delegate {
    return client[getDelegateName(model)] as Delegate;
}

async function getPreviousRecord(
    delegate: Delegate,
    operation: string,
    args: WriteOperationArgs,
): Promise<ModelRecord | null> {
    if (operation === "create") {
        return null;
    }

    if (!args.where) {
        return null;
    }

    return delegate.findUnique({
        where: args.where,
    });
}

async function getNewRecord(
    delegate: Delegate,
    action: AuditAction,
    args: WriteOperationArgs,
    previousRecord: ModelRecord | null,
    result: ModelRecord,
): Promise<ModelRecord> {
    if (action === "DELETE") {
        return previousRecord ?? result;
    }

    const id = getEntityIdValue(previousRecord, result, args.data, args.create);

    if (id === undefined || id === null) {
        return result;
    }

    return (
        (await delegate.findUnique({
            where: {
                id,
            },
        })) ?? result
    );
}

function getAuditAction(
    operation: string,
    previousRecord: ModelRecord | null,
): AuditAction {
    if (operation === "delete") {
        return "DELETE";
    }

    if (operation === "create" || !previousRecord) {
        return "INSERT";
    }

    return "UPDATE";
}

function getAuditChanges(
    action: AuditAction,
    previousRecord: ModelRecord | null,
    newRecord: ModelRecord,
): AuditChange[] {
    if (action === "INSERT") {
        return Object.entries(newRecord).map(([property, value]) => ({
            property,
            previousValue: null,
            newValue: toAuditValue(property, value),
        }));
    }

    if (action === "DELETE") {
        return Object.entries(newRecord).map(([property, value]) => ({
            property,
            previousValue: toAuditValue(property, value),
            newValue: null,
        }));
    }

    if (!previousRecord) {
        return [];
    }

    return Object.entries(newRecord)
        .filter(([property, newValue]) => {
            const previousValue = previousRecord[property];
            return !areEqual(previousValue, newValue);
        })
        .map(([property, newValue]) => ({
            property,
            previousValue: toAuditValue(property, previousRecord[property]),
            newValue: toAuditValue(property, newValue),
        }));
}

function toAuditValue(property: string, value: unknown): AuditJsonValue {
    if (isSensitiveProperty(property)) {
        return "[REDACTED]";
    }

    return toJsonValue(value);
}

function toJsonValue(value: unknown): AuditJsonValue {
    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value === "number" && !Number.isFinite(value)) {
        return String(value);
    }

    if (typeof value === "string" || typeof value === "number") {
        return value;
    }

    if (typeof value === "boolean") {
        return value;
    }

    if (typeof value === "bigint") {
        return value.toString();
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    if (Prisma.Decimal.isDecimal(value)) {
        return value.toString();
    }

    if (value instanceof Uint8Array) {
        return "[bytes]";
    }

    if (Array.isArray(value)) {
        return value.map((item) => toJsonValue(item));
    }

    if (typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([key, nestedValue]) => [
                key,
                toJsonValue(nestedValue),
            ]),
        );
    }

    return String(value);
}

function isSensitiveProperty(property: string): boolean {
    const normalizedProperty = property.toLowerCase().replaceAll(/[^a-z]/g, "");

    return sensitivePropertyNameParts.some((part) =>
        normalizedProperty.includes(part),
    );
}

function areEqual(left: unknown, right: unknown): boolean {
    if (left instanceof Uint8Array && right instanceof Uint8Array) {
        return Buffer.compare(left, right) === 0;
    }

    return (
        JSON.stringify(toJsonValue(left)) === JSON.stringify(toJsonValue(right))
    );
}

function getEntityId(
    previousRecord: ModelRecord | null,
    newRecord: ModelRecord,
    result: ModelRecord,
): string {
    const id = getEntityIdValue(previousRecord, newRecord, result);

    if (id === undefined || id === null) {
        throw new Error("Cannot audit a write result without an entity id.");
    }

    return String(id);
}

function getEntityIdValue(
    ...records: Array<ModelRecord | null | undefined>
): unknown {
    for (const record of records) {
        if (record && "id" in record) {
            return record.id;
        }
    }

    return undefined;
}

function getDelegateName(model: string): string {
    return `${model.charAt(0).toLowerCase()}${model.slice(1)}`;
}
