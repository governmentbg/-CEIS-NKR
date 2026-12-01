import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { signedOpeningDecisionFileName } from "../../documents/opening-decision-document-content";
import type { OpeningDecision } from "../../domain/opening-decision";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";

const { findActiveReferenceByTypeMock, buildArchiveMock } = vi.hoisted(() => ({
    findActiveReferenceByTypeMock: vi.fn(),
    buildArchiveMock: vi.fn(),
}));

vi.mock("../../../../decision-download-archive", () => ({
    buildDecisionDownloadArchive: buildArchiveMock,
}));
vi.mock(
    "../../infrastructure/opening-decision-document-read-only-repository",
    () => ({
        openingDecisionDocumentReadOnlyRepository: {
            findActiveReferenceByType: findActiveReferenceByTypeMock,
        },
    }),
);

const { getSignedOpeningDecisionArchive } = await import(
    "../../application/get-signed-opening-decision-archive/get-signed-opening-decision-archive"
);

const openingDecisionId = createUuid();
const signedDocumentId = createUuid();
const signedPublicationDocumentId = createUuid();
const archive = { entries: [] };

function signedDecision(): OpeningDecision {
    return {
        id: openingDecisionId,
        signedOpeningDecisionDocumentId: signedDocumentId,
    } as OpeningDecision;
}

beforeEach(() => {
    vi.clearAllMocks();
    buildArchiveMock.mockResolvedValue(archive);
});

describe("getSignedOpeningDecisionArchive", () => {
    describe("failure", () => {
        it("reports a decision that has not been signed", async () => {
            // Arrange
            const unsignedDecision = {
                id: openingDecisionId,
                signedOpeningDecisionDocumentId: null,
            } as OpeningDecision;

            // Act
            const result =
                await getSignedOpeningDecisionArchive(unsignedDecision);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(findActiveReferenceByTypeMock).not.toHaveBeenCalled();
            expect(buildArchiveMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("builds the archive with the publication of the active concedent signature", async () => {
            // Arrange
            findActiveReferenceByTypeMock.mockResolvedValue({
                publicationDocumentId: signedPublicationDocumentId,
            });

            // Act
            const result = await getSignedOpeningDecisionArchive(
                signedDecision(),
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(findActiveReferenceByTypeMock).toHaveBeenCalledWith(
                openingDecisionId,
                OpeningDecisionDocumentType.ConcedentSignature,
            );
            expect(buildArchiveMock).toHaveBeenCalledWith({
                decisionFileName: signedOpeningDecisionFileName,
                decisionDocumentId: signedDocumentId,
                publicationDocumentId: signedPublicationDocumentId,
                decisionScopeId: openingDecisionId,
            });
        });

        it("builds the archive without a publication when no active concedent signature exists", async () => {
            // Arrange
            findActiveReferenceByTypeMock.mockResolvedValue(null);

            // Act
            const result = await getSignedOpeningDecisionArchive(
                signedDecision(),
            );

            // Assert
            expectSuccessResult(result);
            expect(buildArchiveMock).toHaveBeenCalledWith(
                expect.objectContaining({ publicationDocumentId: null }),
            );
        });
    });
});
