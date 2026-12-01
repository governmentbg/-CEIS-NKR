import { describe, expect, it } from "vitest";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { deletePreliminaryControlAction } from "../../application/delete-preliminary-control/delete-preliminary-control.action";
import { renamePreliminaryControlAction } from "../../application/rename-preliminary-control/rename-preliminary-control.action";
import {
    createControl,
    generateContent,
    opinion,
} from "./preliminary-control-fixtures";

function findEntry(
    operationType: (typeof applicationLogOperationType)[keyof typeof applicationLogOperationType],
    controlId: string,
) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType,
        contextKey: "preliminaryControlId",
        contextValue: controlId,
    });
}

describe("preliminary control application log", () => {
    describe("success", () => {
        it("records create, rename and delete for the acting administrator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();
            const name = uniqueName("Създаден");
            const newName = uniqueName("Преименуван");

            // Act
            const controlId = await createControl(name);
            expectSuccessResult(
                await renamePreliminaryControlAction({
                    controlId,
                    name: newName,
                }),
            );
            expectSuccessResult(
                await deletePreliminaryControlAction({ controlId }),
            );

            // Assert
            const [created, renamed, deleted] = await Promise.all([
                findEntry(
                    applicationLogOperationType.createProcedureBatchPreliminaryControl,
                    controlId,
                ),
                findEntry(
                    applicationLogOperationType.renameProcedureBatchPreliminaryControl,
                    controlId,
                ),
                findEntry(
                    applicationLogOperationType.deleteProcedureBatchPreliminaryControl,
                    controlId,
                ),
            ]);
            for (const entry of [created, renamed, deleted]) {
                expect(entry?.moduleType).toBe(
                    applicationLogModuleType.procedureBatchPreliminaryControl,
                );
                expect(entry?.createdByUserId).toBe(userId);
            }
            expect(created?.context).toEqual({
                preliminaryControlId: controlId,
                name,
            });
            expect(renamed?.context).toEqual({
                preliminaryControlId: controlId,
                previousName: name,
                name: newName,
            });
            expect(deleted?.context).toEqual({
                preliminaryControlId: controlId,
                name: newName,
            });
        });

        it("records the generated version and its PDF", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();
            const controlId = await createControl();

            // Act
            const result = await generateContent(controlId, "<p>Становище</p>");

            // Assert
            expectSuccessResult(result);
            const entry = await findEntry(
                applicationLogOperationType.generateProcedureBatchPreliminaryControlDocument,
                controlId,
            );
            expect(entry?.createdByUserId).toBe(userId);
            expect(entry?.context).toEqual({
                preliminaryControlId: controlId,
                documentType: opinion,
                versionId: result.value.versionId,
                versionNumber: 1,
                documentId: expect.any(String),
            });
        });
    });
});
