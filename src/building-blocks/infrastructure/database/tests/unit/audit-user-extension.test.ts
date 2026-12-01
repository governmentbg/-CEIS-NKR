import { describe, expect, it, vi } from "vitest";

import { auditActorContext } from "../../audit-actor-context";
import { createAuditUserExtension } from "../../audit-user-extension";

type AllOperationsHandler = (parameters: {
    model: string | undefined;
    operation: string;
    args: unknown;
    query: (args: unknown) => Promise<unknown>;
}) => Promise<unknown>;

type AuditUserExtensionConfig = {
    query: { $allModels: { $allOperations: AllOperationsHandler } };
};

const actorUserId = "11111111-1111-7111-8111-111111111111";
const trackedModel = "PublicationForm";
const untrackedModel = "UntrackedModel";

function buildAllOperationsHandler(): AllOperationsHandler {
    const extensionConfig = createAuditUserExtension()({
        $extends: (config: unknown) => config,
    } as never) as unknown as AuditUserExtensionConfig;

    return extensionConfig.query.$allModels.$allOperations;
}

describe("createAuditUserExtension", () => {
    describe("success", () => {
        it("stamps the actor user id on create data of a model with user tracking fields", async () => {
            // Arrange
            const allOperations = buildAllOperationsHandler();
            const data = { title: "notice" };
            const query = vi.fn(async (args: unknown) => args);

            // Act
            const result = await auditActorContext.runWithUserId(
                actorUserId,
                () =>
                    allOperations({
                        model: trackedModel,
                        operation: "create",
                        args: { data },
                        query,
                    }),
            );

            // Assert
            expect(query).toHaveBeenCalledWith({
                data: {
                    title: "notice",
                    createdByUserId: actorUserId,
                    updatedByUserId: actorUserId,
                },
            });
            expect(result).toEqual({
                data: {
                    title: "notice",
                    createdByUserId: actorUserId,
                    updatedByUserId: actorUserId,
                },
            });
        });

        it("passes operations on a model without user tracking fields through unchanged", async () => {
            // Arrange
            const allOperations = buildAllOperationsHandler();
            const args = { data: { title: "untracked" } };
            const query = vi.fn(async (queryArgs: unknown) => queryArgs);

            // Act
            await auditActorContext.runWithUserId(actorUserId, () =>
                allOperations({
                    model: untrackedModel,
                    operation: "create",
                    args,
                    query,
                }),
            );

            // Assert
            expect(query).toHaveBeenCalledWith(args);
            expect(args).toEqual({ data: { title: "untracked" } });
        });
    });
});
