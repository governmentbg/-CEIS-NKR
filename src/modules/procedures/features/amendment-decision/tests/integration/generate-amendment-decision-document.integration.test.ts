import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { addConcedentEmployee } from "@/tests/integration/shared-initial-data-factory";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";

import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import { getAmendmentDecisionDocumentArchiveDownload } from "../../application/get-amendment-decision-document-archive/get-amendment-decision-document-archive-download";
import { AmendmentDecisionDocumentStatus } from "../../domain/amendment-decision-document-status";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import {
    createDraftAmendmentDecision,
    reachReadyForDownload,
} from "./amendment-decision-initial-data-factory";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

const documentationChanges = [
    {
        documentSectionReference: "Раздел II, т. 4, стр. 12",
        oldText: "30 дни",
        newText: "45 дни",
    },
    {
        documentSectionReference: "Раздел IV, т. 1, стр. 21",
        oldText: "1 000 000 лв.",
        newText: "1 250 000 лв.",
    },
];

// Each case drives several Server Actions (concedent + procedure + amendment
// setup, then one or two PDF generations) against the shared serial integration
// database, so the default 5s per-test budget is raised for the whole suite.
describe("generateAmendmentDecisionDocumentAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("generates the concedent-signature pdf once the decision is ready for sign", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "GenerateAD Ready",
            });
            await reachReadyForDownload(amendmentDecisionId);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await amendmentDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.contentType).toBe("application/pdf");
            expect(document?.size).toBeGreaterThan(0);
            const documents =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            expect(documents).toHaveLength(1);
            expect(documents[0]?.status).toBe(
                AmendmentDecisionDocumentStatus.Active,
            );
        });

        it("renders every conditional section for a state concedent with documentation changes, an additional legal basis, and additional dispositive items", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "GenerateAD FullState",
                concedentType: ConcedentType.State,
            });
            await reachReadyForDownload(amendmentDecisionId, {
                legalBasisCorrection: [
                    AmendmentDecisionLegalBasis.Art79_4_5,
                    AmendmentDecisionLegalBasis.Art81_2,
                    AmendmentDecisionLegalBasis.Art94_2_3,
                ],
                additionalLegalBasis: "Заповед № РД-12 от 2026 г.",
                hasDocumentationChanges: true,
                documentationChanges,
                additionalDispositiveItems: [
                    "Възлагам на директора на дирекция „Концесии“ да предприеме необходимите действия.",
                    "Определям срок за изпълнение от 14 дни.",
                ],
            });

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            const document =
                await amendmentDecisionTestingRepository.findDocumentById(
                    result.value.documentId,
                );
            expect(document?.contentType).toBe("application/pdf");
            expect(document?.size).toBeGreaterThan(0);
        });

        it("archives the previously active document on regeneration", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "GenerateAD Regenerate",
            });
            await reachReadyForDownload(amendmentDecisionId);
            const first = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });
            expectSuccessResult(first);

            // Act
            const second = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(second);
            const documents =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            const active = documents.filter(
                (document) =>
                    document.status === AmendmentDecisionDocumentStatus.Active,
            );
            const archived = documents.filter(
                (document) =>
                    document.status ===
                    AmendmentDecisionDocumentStatus.Archived,
            );
            expect(documents).toHaveLength(2);
            expect(active).toHaveLength(1);
            expect(archived).toHaveLength(1);
            expect(active[0]?.id).toBe(
                second.value.amendmentDecisionDocumentId,
            );
            expect(archived[0]?.id).toBe(
                first.value.amendmentDecisionDocumentId,
            );
        });

        it("returns a presigned download url for a generated document", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "GenerateAD Download",
            });
            await reachReadyForDownload(amendmentDecisionId);
            const generateResult =
                await generateAmendmentDecisionDocumentAction({
                    amendmentDecisionId,
                });
            expectSuccessResult(generateResult);

            // Act
            const downloadResult =
                await getAmendmentDecisionDocumentArchiveDownload(
                    generateResult.value.amendmentDecisionDocumentId,
                );

            // Assert
            expectSuccessResult(downloadResult);
            expect(downloadResult.value.fileName).toMatch(/\.zip$/);
            expect(downloadResult.value.entries.length).toBeGreaterThan(0);
        });
    });

    describe("failure", () => {
        it("rejects generating the document while the decision is still in draft", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "GenerateAD Draft",
            });

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotReadyForDownload,
            );
            const documents =
                await amendmentDecisionTestingRepository.findDocumentsByAmendmentDecisionId(
                    amendmentDecisionId,
                );
            expect(documents).toHaveLength(0);
        });

        it("rejects generating the document once the decision is signed", async () => {
            // Arrange
            const { amendmentProcedureId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "GenerateAD Signed",
                });
            await reachReadyForDownload(amendmentDecisionId);
            await amendmentDecisionTestingRepository.markSigned(
                amendmentProcedureId,
            );

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotEditable,
            );
        });

        it("forbids a download-url caller lacking the procedures.manage permission", async () => {
            // Arrange
            const { organizationId, employeeUserId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "GenerateAD NoPermission",
                });
            await reachReadyForDownload(amendmentDecisionId);
            const generateResult =
                await generateAmendmentDecisionDocumentAction({
                    amendmentDecisionId,
                });
            expectSuccessResult(generateResult);
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("generate-ad-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                getAmendmentDecisionDocumentArchiveDownload(
                    generateResult.value.amendmentDecisionDocumentId,
                ),
            ).rejects.toThrow();
        });
    });
});
