import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createProcedureDocumentAction } from "../../application/create-procedure-document/create-procedure-document.action";
import { getProcedureDocumentEntryDownloadUrlAction } from "../../application/get-procedure-document-entry-download-url/get-procedure-document-entry-download-url.action";
import { updateProcedureDocumentCurrentVersionAction } from "../../application/update-procedure-document-current-version/update-procedure-document-current-version.action";
import { updateProcedureDocumentStatusAction } from "../../application/update-procedure-document-status/update-procedure-document-status.action";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "./procedure-document-testing-repository";

const missingId = "00000000-0000-7000-8000-000000000002";

describe("getProcedureDocumentEntryDownloadUrlAction", () => {
    describe("success", () => {
        it("returns a presigned download URL for the active entry of an unpublished procedure when the caller can manage the procedure", async () => {
            // Arrange
            const { procedureDocumentId, activeEntryId, activeDocumentId } =
                await createDocumentWithTwoVersions();
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(
                    activeDocumentId,
                );
            expectSuccessResult(expectedUrlResult);

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: activeEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download URL to an anonymous caller for the public active entry of a published procedure", async () => {
            // Arrange
            const {
                procedureId,
                procedureDocumentId,
                activeEntryId,
                activeDocumentId,
            } = await createDocumentWithTwoVersions();
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(
                    activeDocumentId,
                );
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: activeEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download URL to an anonymous caller for a public superseded entry of a published procedure", async () => {
            // Arrange
            const {
                procedureId,
                procedureDocumentId,
                supersededEntryId,
                supersededDocumentId,
            } = await createDocumentWithTwoVersions();
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(
                    supersededDocumentId,
                );
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: supersededEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download URL for a hidden superseded entry when the caller can manage the procedure", async () => {
            // Arrange
            const {
                procedureId,
                procedureDocumentId,
                supersededEntryId,
                supersededDocumentId,
            } = await createDocumentWithTwoVersions();
            await procedureDocumentTestingRepository.markEntryPrivate(
                supersededEntryId,
            );
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(
                    supersededDocumentId,
                );
            expectSuccessResult(expectedUrlResult);

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: supersededEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });
    });

    describe("failure", () => {
        it("returns a not-found result for a deleted document", async () => {
            // Arrange
            const { procedureDocumentId, activeEntryId } =
                await createDocumentWithTwoVersions();
            const deleteResult = await updateProcedureDocumentStatusAction({
                procedureDocumentId,
            });
            expectSuccessResult(deleteResult);

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: activeEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for an entry that belongs to a different document", async () => {
            // Arrange
            const first = await createDocumentWithTwoVersions();
            const second = await createDocumentWithTwoVersions();

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId: first.procedureDocumentId,
                procedureDocumentEntryId: second.activeEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for an entry id that does not exist", async () => {
            // Arrange
            const { procedureDocumentId } =
                await createDocumentWithTwoVersions();
            signOut();

            // Act
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId,
                procedureDocumentEntryId: missingId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids an anonymous caller from downloading a hidden superseded entry of a published procedure", async () => {
            // Arrange
            const { procedureId, procedureDocumentId, supersededEntryId } =
                await createDocumentWithTwoVersions();
            await procedureDocumentTestingRepository.markEntryPrivate(
                supersededEntryId,
            );
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            signOut();

            // Act / Assert
            await expect(
                getProcedureDocumentEntryDownloadUrlAction({
                    procedureDocumentId,
                    procedureDocumentEntryId: supersededEntryId,
                }),
            ).rejects.toThrow();
        });

        it("forbids an anonymous caller from downloading an entry of a private document", async () => {
            // Arrange
            const { procedureId, procedureDocumentId, activeEntryId } =
                await createDocumentWithTwoVersions();
            await procedureDocumentTestingRepository.markDocumentPrivate(
                procedureDocumentId,
            );
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            signOut();

            // Act / Assert
            await expect(
                getProcedureDocumentEntryDownloadUrlAction({
                    procedureDocumentId,
                    procedureDocumentEntryId: activeEntryId,
                }),
            ).rejects.toThrow();
        });

        it("forbids an anonymous caller from downloading a public active entry of an unpublished procedure", async () => {
            // Arrange
            const { procedureDocumentId, activeEntryId } =
                await createDocumentWithTwoVersions();
            signOut();

            // Act / Assert
            await expect(
                getProcedureDocumentEntryDownloadUrlAction({
                    procedureDocumentId,
                    procedureDocumentEntryId: activeEntryId,
                }),
            ).rejects.toThrow();
        });
    });
});

async function createDocumentWithTwoVersions(): Promise<{
    readonly procedureId: string;
    readonly procedureDocumentId: string;
    readonly activeEntryId: string;
    readonly activeDocumentId: string;
    readonly supersededEntryId: string;
    readonly supersededDocumentId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("Org"),
        concedentName: uniqueName("Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("Concession"),
    });

    const firstVersion = await createPublicImageDocument({
        scopeId: procedureId,
    });
    const createResult = await createProcedureDocumentAction({
        procedureId,
        documentId: firstVersion.documentId,
        type: ProcedureDocumentType.Other,
        description: uniqueName("Documentation"),
    });
    expectSuccessResult(createResult);
    const { procedureDocumentId } = createResult.value;

    const secondVersion = await createPublicImageDocument({
        scopeId: procedureId,
    });
    const updateResult = await updateProcedureDocumentCurrentVersionAction({
        procedureDocumentId,
        documentId: secondVersion.documentId,
    });
    expectSuccessResult(updateResult);

    const entries =
        await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
            procedureDocumentId,
        );
    const activeEntry = entries.find((entry) => entry.activeUntil === null);
    const supersededEntry = entries.find((entry) => entry.activeUntil !== null);

    expect(activeEntry).toBeDefined();
    expect(supersededEntry).toBeDefined();
    if (activeEntry === undefined || supersededEntry === undefined) {
        throw new Error("Expected both an active and a superseded entry.");
    }

    return {
        procedureId,
        procedureDocumentId,
        activeEntryId: activeEntry.id,
        activeDocumentId: activeEntry.documentId,
        supersededEntryId: supersededEntry.id,
        supersededDocumentId: supersededEntry.documentId,
    };
}
