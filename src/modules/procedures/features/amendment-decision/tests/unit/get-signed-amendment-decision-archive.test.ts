import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { getSignedAmendmentDecisionArchive } from "../../application/get-signed-amendment-decision-archive/get-signed-amendment-decision-archive";
import { signedAmendmentDecisionFileName } from "../../documents/amendment-decision-document-content";
import {
    AmendmentDecision,
    type AmendmentDecisionProps,
} from "../../domain/amendment-decision";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const { buildDecisionDownloadArchiveMock, findActiveReferenceMock } =
    vi.hoisted(() => ({
        buildDecisionDownloadArchiveMock: vi.fn(),
        findActiveReferenceMock: vi.fn(),
    }));

vi.mock("@/modules/procedures/decision-download-archive", () => ({
    buildDecisionDownloadArchive: buildDecisionDownloadArchiveMock,
}));

vi.mock(
    "../../infrastructure/amendment-decision-document-read-only-repository",
    () => ({
        amendmentDecisionDocumentReadOnlyRepository: {
            findActiveReference: findActiveReferenceMock,
        },
    }),
);

const amendmentDecisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const signedDocumentId = "019ee082-3000-7000-a92b-03af505a2bb6";
const publicationDocumentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const archive = { fileName: "signed.zip", entries: [] };

function buildAmendmentDecision(
    overrides: Partial<AmendmentDecisionProps> = {},
): AmendmentDecision {
    return new AmendmentDecision({
        id: amendmentDecisionId,
        procedureId: "019ee082-1de6-7000-a92b-01af505a2bb6",
        status: AmendmentDecisionStatus.Signed,
        legalBasisCorrection: [],
        additionalLegalBasis: null,
        factualCircumstances: null,
        hasDocumentationChanges: null,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: null,
        signedAmendmentDecisionDocumentId: signedDocumentId,
        decisionNumber: "AD-42/2026",
        decisionDate: new Date("2026-07-01T00:00:00.000Z"),
        ...overrides,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    buildDecisionDownloadArchiveMock.mockResolvedValue(archive);
});

describe("getSignedAmendmentDecisionArchive", () => {
    describe("success", () => {
        it("bundles the signed decision with the active version's publication snapshot", async () => {
            // Arrange
            const amendmentDecision = buildAmendmentDecision();
            findActiveReferenceMock.mockResolvedValue({
                id: "019ee082-5000-7000-a92b-05af505a2bb6",
                amendmentDecisionId,
                documentId: "019ee082-6000-7000-a92b-06af505a2bb6",
                publicationDocumentId,
            });

            // Act
            const result =
                await getSignedAmendmentDecisionArchive(amendmentDecision);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(findActiveReferenceMock).toHaveBeenCalledWith(
                amendmentDecisionId,
            );
            expect(buildDecisionDownloadArchiveMock).toHaveBeenCalledWith({
                decisionFileName: signedAmendmentDecisionFileName,
                decisionDocumentId: signedDocumentId,
                publicationDocumentId,
                decisionScopeId: amendmentDecisionId,
            });
        });

        it("bundles the signed decision alone when there is no active version", async () => {
            // Arrange
            const amendmentDecision = buildAmendmentDecision();
            findActiveReferenceMock.mockResolvedValue(null);

            // Act
            const result =
                await getSignedAmendmentDecisionArchive(amendmentDecision);

            // Assert
            expectSuccessResult(result);
            expect(buildDecisionDownloadArchiveMock).toHaveBeenCalledWith({
                decisionFileName: signedAmendmentDecisionFileName,
                decisionDocumentId: signedDocumentId,
                publicationDocumentId: null,
                decisionScopeId: amendmentDecisionId,
            });
        });
    });

    describe("failure", () => {
        it("rejects a decision without a signed document as not found", async () => {
            // Arrange
            const amendmentDecision = buildAmendmentDecision({
                status: AmendmentDecisionStatus.ReadyForSign,
                signedAmendmentDecisionDocumentId: null,
            });

            // Act
            const result =
                await getSignedAmendmentDecisionArchive(amendmentDecision);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findActiveReferenceMock).not.toHaveBeenCalled();
            expect(buildDecisionDownloadArchiveMock).not.toHaveBeenCalled();
        });
    });
});
