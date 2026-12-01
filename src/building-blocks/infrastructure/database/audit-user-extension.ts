import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { auditActorContext } from "./audit-actor-context";

const createOperations = new Set([
    "create",
    "createMany",
    "createManyAndReturn",
]);
const updateOperations = new Set([
    "update",
    "updateMany",
    "updateManyAndReturn",
]);
const userTrackingFields = ["createdByUserId", "updatedByUserId"] as const;

type WriteOperationArgs = {
    data?: unknown;
    create?: unknown;
    update?: unknown;
};

type MutableData = Record<string, unknown>;

export function createAuditUserExtension() {
    return Prisma.defineExtension({
        name: "audit-user",
        query: {
            $allModels: {
                async $allOperations({ model, operation, args, query }) {
                    if (
                        !model ||
                        !isWriteOperation(operation) ||
                        !hasUserTrackingFields(model)
                    ) {
                        return query(args);
                    }

                    const currentUserId =
                        await auditActorContext.getCurrentAuditActorUserIdOrDefault();
                    const writeArgs = args as WriteOperationArgs;

                    if (createOperations.has(operation)) {
                        fillCreateData(writeArgs.data, currentUserId);
                    }

                    if (updateOperations.has(operation)) {
                        fillUpdateData(writeArgs.data, currentUserId);
                    }

                    if (operation === "upsert") {
                        fillCreateData(writeArgs.create, currentUserId);
                        fillUpdateData(writeArgs.update, currentUserId);
                    }

                    return query(args);
                },
            },
        },
    });
}

function isWriteOperation(operation: string): boolean {
    return (
        createOperations.has(operation) ||
        updateOperations.has(operation) ||
        operation === "upsert"
    );
}

function fillCreateData(data: unknown, currentUserId: string): void {
    for (const row of toRows(data)) {
        row.createdByUserId = currentUserId;
        row.updatedByUserId = currentUserId;
    }
}

function fillUpdateData(data: unknown, currentUserId: string): void {
    for (const row of toRows(data)) {
        row.updatedByUserId = currentUserId;
    }
}

function toRows(data: unknown): MutableData[] {
    const rows = Array.isArray(data) ? data : [data];

    return rows.filter(isMutableData);
}

function hasUserTrackingFields(model: string): boolean {
    const scalarFields = (Prisma as unknown as Record<string, unknown>)[
        `${model}ScalarFieldEnum`
    ];

    if (!isMutableData(scalarFields)) {
        return false;
    }

    return userTrackingFields.every((field) => scalarFields[field] === field);
}

function isMutableData(value: unknown): value is MutableData {
    return !!value && typeof value === "object" && !Array.isArray(value);
}
