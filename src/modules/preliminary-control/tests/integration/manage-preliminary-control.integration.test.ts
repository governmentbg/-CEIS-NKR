import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createPreliminaryControlAction } from "../../application/create-preliminary-control/create-preliminary-control.action";
import { deletePreliminaryControlAction } from "../../application/delete-preliminary-control/delete-preliminary-control.action";
import { renamePreliminaryControlAction } from "../../application/rename-preliminary-control/rename-preliminary-control.action";
import { ProcedureBatchPreliminaryControlDocumentType } from "../../domain/procedure-batch-preliminary-control-document-type";
import { createControl, generateContent } from "./preliminary-control-fixtures";
import { preliminaryControlTestingRepository } from "./preliminary-control-testing-repository";

describe("createPreliminaryControlAction", () => {
    describe("success", () => {
        it("inserts the control and one empty active draft per document type", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const name = uniqueName("Морски плаж");

            // Act
            const result = await createPreliminaryControlAction({ name });

            // Assert
            expectSuccessResult(result);
            const { controlId } = result.value;
            const control =
                await preliminaryControlTestingRepository.findControl(
                    controlId,
                );
            expect(control?.name).toBe(name);
            await expect(
                preliminaryControlTestingRepository.countVersions(controlId),
            ).resolves.toBe(2);
            for (const type of Object.values(
                ProcedureBatchPreliminaryControlDocumentType,
            )) {
                const versions =
                    await preliminaryControlTestingRepository.findVersions(
                        controlId,
                        type,
                    );
                expect(versions).toHaveLength(1);
                expect(versions[0]).toMatchObject({
                    status: "ACTIVE",
                    versionNumber: 1,
                    htmlContent: "",
                    documentId: null,
                    generatedAt: null,
                });
            }
        });
    });

    describe("failure", () => {
        it("rejects an empty name", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPreliminaryControlAction({ name: " " });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("forbids a system moderator, who does not manage all procedures", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                createPreliminaryControlAction({
                    name: uniqueName("Забранен"),
                }),
            ).rejects.toThrow();
        });
    });
});

describe("renamePreliminaryControlAction", () => {
    describe("success", () => {
        it("renames the control", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const newName = uniqueName("Ново наименование");

            // Act
            const result = await renamePreliminaryControlAction({
                controlId,
                name: newName,
            });

            // Assert
            expectSuccessResult(result);
            const control =
                await preliminaryControlTestingRepository.findControl(
                    controlId,
                );
            expect(control?.name).toBe(newName);
        });
    });

    describe("failure", () => {
        it("reports an unknown control as not found", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const unknownControlId = "0199a5c1-0000-7000-8000-0000000000ff";

            // Act
            const result = await renamePreliminaryControlAction({
                controlId: unknownControlId,
                name: uniqueName("Няма"),
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });

        it("forbids a system moderator and keeps the name", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const name = uniqueName("Непроменено");
            const controlId = await createControl(name);
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                renamePreliminaryControlAction({
                    controlId,
                    name: uniqueName("Забранено"),
                }),
            ).rejects.toThrow();
            const control =
                await preliminaryControlTestingRepository.findControl(
                    controlId,
                );
            expect(control?.name).toBe(name);
        });
    });
});

describe("deletePreliminaryControlAction", () => {
    describe("success", () => {
        it("deletes the control and both of its drafts while nothing is generated", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();

            // Act
            const result = await deletePreliminaryControlAction({ controlId });

            // Assert
            expectSuccessResult(result);
            await expect(
                preliminaryControlTestingRepository.findControl(controlId),
            ).resolves.toBeNull();
            await expect(
                preliminaryControlTestingRepository.countVersions(controlId),
            ).resolves.toBe(0);
        });
    });

    describe("failure", () => {
        it("refuses once a PDF has been generated and keeps every row", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            expectSuccessResult(
                await generateContent(controlId, "<p>Становище</p>"),
            );

            // Act
            const result = await deletePreliminaryControlAction({ controlId });

            // Assert
            expectFailureResult(result, { kind: "state" });
            await expect(
                preliminaryControlTestingRepository.findControl(controlId),
            ).resolves.not.toBeNull();
            await expect(
                preliminaryControlTestingRepository.countVersions(controlId),
            ).resolves.toBe(2);
        });

        it("forbids a system moderator and keeps the control", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                deletePreliminaryControlAction({ controlId }),
            ).rejects.toThrow();
            await expect(
                preliminaryControlTestingRepository.findControl(controlId),
            ).resolves.not.toBeNull();
        });
    });
});
