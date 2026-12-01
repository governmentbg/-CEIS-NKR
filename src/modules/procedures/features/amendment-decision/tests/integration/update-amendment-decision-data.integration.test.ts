import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { addConcedentEmployee } from "@/tests/integration/shared-initial-data-factory";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";

import { updateAmendmentDecisionDataAction } from "../../application/update-amendment-decision-data/update-amendment-decision-data.action";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";
import {
    buildUpdateAmendmentDecisionDataInput,
    createDraftAmendmentDecision,
    validFactualCircumstances,
    validSignatoryName,
} from "./amendment-decision-initial-data-factory";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

describe("updateAmendmentDecisionDataAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("saves the decision data and moves the decision from draft to ready-for-download", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD Success",
            });
            const additionalLegalBasis = "Заповед № РД-12 от 2026 г.";
            const additionalDispositiveItems = [
                "Възлагам на директора на дирекция „Концесии“ да предприеме необходимите действия.",
            ];

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    legalBasisCorrection: [
                        AmendmentDecisionLegalBasis.Art79_4_5,
                        AmendmentDecisionLegalBasis.Art94_2_3,
                    ],
                    additionalLegalBasis,
                    additionalDispositiveItems,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
            expect(persisted?.legalBasisCorrection).toEqual([
                AmendmentDecisionLegalBasis.Art79_4_5,
                AmendmentDecisionLegalBasis.Art94_2_3,
            ]);
            expect(persisted?.additionalLegalBasis).toBe(additionalLegalBasis);
            expect(persisted?.factualCircumstances).toBe(
                validFactualCircumstances,
            );
            expect(persisted?.hasDocumentationChanges).toBe(false);
            expect(persisted?.additionalDispositiveItems).toEqual(
                additionalDispositiveItems,
            );
            expect(persisted?.signatoryName).toBe(validSignatoryName);
        });

        it("stores the documentation changes table when the documentation changes", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD Changes",
            });
            const documentationChanges = [
                {
                    documentSectionReference: "Раздел II, т. 4, стр. 12",
                    oldText: "30 дни",
                    newText: "45 дни",
                },
            ];

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    hasDocumentationChanges: true,
                    documentationChanges,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.hasDocumentationChanges).toBe(true);
            expect(persisted?.documentationChanges).toEqual(
                documentationChanges,
            );
        });

        it("keeps the decision in ready-for-download when the data is saved again", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD Resave",
            });
            const first = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId),
            );
            expectSuccessResult(first);
            const factualCircumstances = "Коригиран текст на фактите.";

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    factualCircumstances,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
            expect(persisted?.factualCircumstances).toBe(factualCircumstances);
        });
    });

    describe("failure", () => {
        it("rejects an empty legal basis for the correction", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD NoBasis",
            });

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    legalBasisCorrection: [],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalBasisCorrection"]],
            });
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(AmendmentDecisionStatus.Draft);
        });

        it("rejects missing factual circumstances", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD NoFacts",
            });

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    factualCircumstances: "",
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["factualCircumstances"]],
            });
        });

        it("rejects an empty documentation changes table when the documentation changes", async () => {
            // Arrange
            const { amendmentDecisionId } = await createDraftAmendmentDecision({
                namePrefix: "UpdateAD EmptyTable",
            });

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, {
                    hasDocumentationChanges: true,
                    documentationChanges: [],
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.documentationChangesRequired,
            );
        });

        it("rejects editing a signed decision", async () => {
            // Arrange
            const { amendmentProcedureId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "UpdateAD Signed",
                });
            await amendmentDecisionTestingRepository.markSigned(
                amendmentProcedureId,
            );

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(amendmentDecisionId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotEditable,
            );
        });

        it("returns a not-found result for an unknown amendment decision", async () => {
            // Arrange
            const unknownAmendmentDecisionId = createUuid();

            // Act
            const result = await updateAmendmentDecisionDataAction(
                buildUpdateAmendmentDecisionDataInput(
                    unknownAmendmentDecisionId,
                ),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a caller lacking the procedures.manage permission and leaves the decision in draft", async () => {
            // Arrange
            const { organizationId, employeeUserId, amendmentDecisionId } =
                await createDraftAmendmentDecision({
                    namePrefix: "UpdateAD NoPermission",
                });
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("update-ad-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                updateAmendmentDecisionDataAction(
                    buildUpdateAmendmentDecisionDataInput(amendmentDecisionId),
                ),
            ).rejects.toThrow();
            const persisted =
                await amendmentDecisionTestingRepository.findById(
                    amendmentDecisionId,
                );
            expect(persisted?.status).toBe(AmendmentDecisionStatus.Draft);
        });
    });
});
