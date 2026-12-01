import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { addConcedentEmployee } from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createConcessionaireSelectionDecisionAction } from "../../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import {
    createDraftConcessionaireSelectionDecision,
    createOpenProcedure,
    reachSigned,
} from "./concessionaire-selection-decision-initial-data-factory";
import { concessionaireSelectionDecisionTestingRepository } from "./concessionaire-selection-decision-testing-repository";

describe("createConcessionaireSelectionDecisionAction", {
    timeout: 60_000,
}, () => {
    describe("success", () => {
        it("creates a draft decision for an open procedure", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure({
                namePrefix: "CreateCSD Success",
            });

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findByProcedureIdAndKind(
                    procedureId,
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                );
            expect(persisted?.id).toBe(
                result.value.concessionaireSelectionDecisionId,
            );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });

        it("creates a draft second-place decision once the award decision is signed", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CreateCSD2 Success",
                });
            await reachSigned(concessionaireSelectionDecisionId);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findByProcedureIdAndKind(
                    procedureId,
                    ConcessionaireSelectionDecisionKind.SecondRanked,
                );
            expect(persisted?.id).toBe(
                result.value.concessionaireSelectionDecisionId,
            );
            expect(persisted?.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
            expect(persisted?.concessionValue).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a procedure that is still a draft", async () => {
            // Arrange
            await createOpenProcedure({ namePrefix: "CreateCSD Draft" });
            const draftResult = await createProcedureAction({
                concessionName: uniqueName("CreateCSD Draft Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(draftResult);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId: draftResult.value.procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            );
        });

        it("rejects a second first-ranked decision for the same procedure", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure({
                namePrefix: "CreateCSD Duplicate",
            });
            const firstResult =
                await createConcessionaireSelectionDecisionAction({
                    procedureId,
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                });
            expectSuccessResult(firstResult);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionAlreadyExists,
            );
        });

        it("rejects a second-place decision while the award decision is unsigned", async () => {
            // Arrange
            const { procedureId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CreateCSD2 Unsigned",
                });

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
            );
        });

        it("rejects a second-place decision when no award decision exists", async () => {
            // Arrange
            const { procedureId } = await createOpenProcedure({
                namePrefix: "CreateCSD2 Missing",
            });

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
            );
        });

        it("rejects a second second-place decision for the same procedure", async () => {
            // Arrange
            const { procedureId, concessionaireSelectionDecisionId } =
                await createDraftConcessionaireSelectionDecision({
                    namePrefix: "CreateCSD2 Duplicate",
                });
            await reachSigned(concessionaireSelectionDecisionId);
            const firstResult =
                await createConcessionaireSelectionDecisionAction({
                    procedureId,
                    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                });
            expectSuccessResult(firstResult);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .secondRankConcessionaireSelectionDecisionAlreadyExists,
            );
        });

        it("forbids a caller lacking the procedures.manage permission", async () => {
            // Arrange
            const { organizationId, employeeUserId, procedureId } =
                await createOpenProcedure({
                    namePrefix: "CreateCSD NoPermission",
                });
            await addConcedentEmployee({
                organizationId,
                inviterUserId: employeeUserId,
                email: uniqueEmail("create-csd-nopermission-clerk"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsEmployee: true,
            });

            // Act & Assert
            await expect(
                createConcessionaireSelectionDecisionAction({
                    procedureId,
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                }),
            ).rejects.toThrow();
            const persisted =
                await concessionaireSelectionDecisionTestingRepository.findByProcedureIdAndKind(
                    procedureId,
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                );
            expect(persisted).toBeNull();
        });
    });
});
