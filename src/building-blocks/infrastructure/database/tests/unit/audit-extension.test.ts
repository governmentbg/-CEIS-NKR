import { describe, expect, it, vi } from "vitest";

import { auditActorContext } from "../../audit-actor-context";
import { createAuditExtension } from "../../audit-extension";

type AllOperationsHandler = (parameters: {
    model: string;
    operation: string;
    args: unknown;
    query: (args: unknown) => Promise<unknown>;
}) => Promise<unknown>;

type AuditExtensionConfig = {
    query: { $allModels: { $allOperations: AllOperationsHandler } };
};

const actorUserId = "11111111-1111-7111-8111-111111111111";
const model = "PublicationForm";

function createFakeClient() {
    return {
        auditEntry: {
            create: vi.fn(async () => undefined),
            createMany: vi.fn(async () => undefined),
        },
        publicationForm: {
            findUnique: vi.fn(async (): Promise<unknown> => null),
            findMany: vi.fn(async (): Promise<unknown[]> => []),
            updateManyAndReturn: vi.fn(async (): Promise<unknown[]> => []),
        },
    };
}

type FakeClient = ReturnType<typeof createFakeClient>;

function buildAllOperations(client: FakeClient): AllOperationsHandler {
    const extensionConfig = createAuditExtension(client)({
        $extends: (config: unknown) => config,
    } as never) as unknown as AuditExtensionConfig;

    return extensionConfig.query.$allModels.$allOperations;
}

function runOperation(
    allOperations: AllOperationsHandler,
    operation: string,
    args: unknown,
    query: (args: unknown) => Promise<unknown>,
): Promise<unknown> {
    return auditActorContext.runWithUserId(actorUserId, () =>
        allOperations({ model, operation, args, query }),
    );
}

describe("createAuditExtension", () => {
    describe("success", () => {
        it("records an INSERT of a created row with its serialised columns", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const createdAt = new Date("2026-10-01T00:00:00.000Z");
            const createdRecord = {
                id: "f9",
                apiToken: "abc",
                sizeBytes: 10n,
                createdAt,
                payload: Uint8Array.of(1, 2),
                unsupported: Symbol("x"),
            };
            client.publicationForm.findUnique.mockResolvedValue(createdRecord);
            const query = vi.fn(async () => ({ id: "f9" }));

            // Act
            const result = await runOperation(
                allOperations,
                "create",
                { data: { id: "f9" } },
                query,
            );

            // Assert
            expect(result).toEqual({ id: "f9" });
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: {
                    id: expect.any(String),
                    action: "INSERT",
                    entityName: model,
                    entityId: "f9",
                    executedByUserId: actorUserId,
                    changes: [
                        { property: "id", previousValue: null, newValue: "f9" },
                        {
                            property: "apiToken",
                            previousValue: null,
                            newValue: "[REDACTED]",
                        },
                        {
                            property: "sizeBytes",
                            previousValue: null,
                            newValue: "10",
                        },
                        {
                            property: "createdAt",
                            previousValue: null,
                            newValue: createdAt.toISOString(),
                        },
                        {
                            property: "payload",
                            previousValue: null,
                            newValue: "[bytes]",
                        },
                        {
                            property: "unsupported",
                            previousValue: null,
                            newValue: "Symbol(x)",
                        },
                    ],
                },
            });
        });

        it("uses the write result as the new record when the created row cannot be re-read", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const query = vi.fn(async () => ({ id: "c1", title: "Created" }));

            // Act
            await runOperation(
                allOperations,
                "create",
                { data: { id: "c1", title: "Created" } },
                query,
            );

            // Assert
            expect(client.publicationForm.findUnique).toHaveBeenCalledWith({
                where: { id: "c1" },
            });
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "INSERT",
                    entityId: "c1",
                    changes: [
                        { property: "id", previousValue: null, newValue: "c1" },
                        {
                            property: "title",
                            previousValue: null,
                            newValue: "Created",
                        },
                    ],
                }),
            });
        });

        it("audits an update with only the changed columns and compares byte arrays by content", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const previousRecord = {
                id: "u1",
                title: "Old",
                content: Uint8Array.of(1, 2),
            };
            const newRecord = {
                id: "u1",
                title: "New",
                content: Uint8Array.of(1, 2),
            };
            client.publicationForm.findUnique
                .mockResolvedValueOnce(previousRecord)
                .mockResolvedValueOnce(newRecord);
            const query = vi.fn(async () => newRecord);

            // Act
            await runOperation(
                allOperations,
                "update",
                { where: { id: "u1" }, data: { title: "New" } },
                query,
            );

            // Assert
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "UPDATE",
                    entityId: "u1",
                    changes: [
                        {
                            property: "title",
                            previousValue: "Old",
                            newValue: "New",
                        },
                    ],
                }),
            });
        });

        it("treats an update without a where clause as an INSERT of the write result", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const query = vi.fn(async () => ({
                id: "u2",
                title: "Untargeted",
            }));
            client.publicationForm.findUnique.mockResolvedValue({
                id: "u2",
                title: "Untargeted",
            });

            // Act
            await runOperation(
                allOperations,
                "update",
                { data: { title: "Untargeted" } },
                query,
            );

            // Assert
            expect(client.publicationForm.findUnique).toHaveBeenCalledTimes(1);
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "INSERT",
                    entityId: "u2",
                }),
            });
        });

        it("records a DELETE with the previous values as the old columns", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const previousRecord = { id: "d1", title: "Gone" };
            client.publicationForm.findUnique.mockResolvedValue(previousRecord);
            const query = vi.fn(async () => previousRecord);

            // Act
            await runOperation(
                allOperations,
                "delete",
                { where: { id: "d1" } },
                query,
            );

            // Assert
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "DELETE",
                    entityId: "d1",
                    changes: [
                        { property: "id", previousValue: "d1", newValue: null },
                        {
                            property: "title",
                            previousValue: "Gone",
                            newValue: null,
                        },
                    ],
                }),
            });
        });

        it("falls back to the write result for a DELETE whose row is no longer readable", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const deletedRecord = { id: "d2", title: "Vanished" };
            client.publicationForm.findUnique.mockResolvedValue(null);
            const query = vi.fn(async () => deletedRecord);

            // Act
            await runOperation(
                allOperations,
                "delete",
                { where: { id: "d2" } },
                query,
            );

            // Assert
            expect(client.auditEntry.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "DELETE",
                    entityId: "d2",
                    changes: [
                        {
                            property: "id",
                            previousValue: "d2",
                            newValue: null,
                        },
                        {
                            property: "title",
                            previousValue: "Vanished",
                            newValue: null,
                        },
                    ],
                }),
            });
        });

        it("writes no audit entries for createMany without data", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const writeResult = { count: 0 };
            const query = vi.fn(async () => writeResult);

            // Act
            const result = await runOperation(
                allOperations,
                "createMany",
                {},
                query,
            );

            // Assert
            expect(result).toBe(writeResult);
            expect(client.publicationForm.findMany).toHaveBeenCalledWith({
                where: { id: { in: [] } },
            });
            expect(client.auditEntry.createMany).not.toHaveBeenCalled();
        });

        it("audits a createMany with a single data object as one inserted row", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const insertedRecord = { id: "s1", title: "Single" };
            client.publicationForm.findMany.mockResolvedValue([insertedRecord]);
            const query = vi.fn(async () => ({ count: 1 }));

            // Act
            await runOperation(
                allOperations,
                "createMany",
                { data: insertedRecord },
                query,
            );

            // Assert
            expect(client.publicationForm.findMany).toHaveBeenCalledWith({
                where: { id: { in: ["s1"] } },
            });
            expect(client.auditEntry.createMany).toHaveBeenCalledWith({
                data: [
                    expect.objectContaining({
                        action: "INSERT",
                        entityId: "s1",
                        changes: [
                            {
                                property: "id",
                                previousValue: null,
                                newValue: "s1",
                            },
                            {
                                property: "title",
                                previousValue: null,
                                newValue: "Single",
                            },
                        ],
                    }),
                ],
            });
        });

        it("narrows an updateMany without a where clause to the rows read beforehand", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const previousRecord = { id: "b1", title: "Old" };
            const updatedRecord = { id: "b1", title: "Bulk" };
            client.publicationForm.findMany.mockResolvedValue([previousRecord]);
            client.publicationForm.updateManyAndReturn.mockResolvedValue([
                updatedRecord,
            ]);
            const query = vi.fn();

            // Act
            const result = await runOperation(
                allOperations,
                "updateMany",
                { data: { title: "Bulk" } },
                query,
            );

            // Assert
            expect(result).toEqual({ count: 1 });
            expect(query).not.toHaveBeenCalled();
            expect(
                client.publicationForm.updateManyAndReturn,
            ).toHaveBeenCalledWith({
                data: { title: "Bulk" },
                where: { AND: [{}, { id: { in: ["b1"] } }] },
            });
            expect(client.auditEntry.createMany).toHaveBeenCalledWith({
                data: [
                    expect.objectContaining({
                        action: "UPDATE",
                        entityId: "b1",
                        changes: [
                            {
                                property: "title",
                                previousValue: "Old",
                                newValue: "Bulk",
                            },
                        ],
                    }),
                ],
            });
        });

        it("returns the updated rows re-read with the requested projection for updateManyAndReturn", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const select = { id: true };
            const rereadRows = [{ id: "m1" }];
            client.publicationForm.findMany
                .mockResolvedValueOnce([{ id: "m1" }])
                .mockResolvedValueOnce(rereadRows);
            client.publicationForm.updateManyAndReturn.mockResolvedValue([
                { id: "m1", title: "X" },
            ]);
            const query = vi.fn();

            // Act
            const result = await runOperation(
                allOperations,
                "updateManyAndReturn",
                { where: { title: "Draft" }, data: { title: "X" }, select },
                query,
            );

            // Assert
            expect(result).toBe(rereadRows);
            expect(client.publicationForm.findMany).toHaveBeenLastCalledWith({
                where: { id: { in: ["m1"] } },
                select,
                omit: undefined,
                include: undefined,
            });
        });

        it("audits an updated row that was not read beforehand with no changes", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            client.publicationForm.updateManyAndReturn.mockResolvedValue([
                { id: "late1", title: "Late" },
            ]);
            const query = vi.fn();

            // Act
            const result = await runOperation(
                allOperations,
                "updateMany",
                { where: { title: "Draft" }, data: { title: "Late" } },
                query,
            );

            // Assert
            expect(result).toEqual({ count: 1 });
            expect(client.auditEntry.createMany).toHaveBeenCalledWith({
                data: [
                    expect.objectContaining({
                        action: "UPDATE",
                        entityId: "late1",
                        changes: [],
                    }),
                ],
            });
        });
    });

    describe("failure", () => {
        it("rejects a created row whose result and arguments carry no entity id", async () => {
            // Arrange
            const client = createFakeClient();
            const allOperations = buildAllOperations(client);
            const query = vi.fn(async () => ({ title: "No id" }));

            // Act
            const writePromise = runOperation(
                allOperations,
                "create",
                { data: { title: "No id" } },
                query,
            );

            // Assert
            await expect(writePromise).rejects.toThrow(
                "Cannot audit a write result without an entity id.",
            );
            expect(client.auditEntry.create).not.toHaveBeenCalled();
        });
    });
});
