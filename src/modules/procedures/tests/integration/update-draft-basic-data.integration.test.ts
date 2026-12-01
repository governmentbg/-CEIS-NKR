import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedureAction } from "../../features/procedure/application/create-procedure/create-procedure.action";
import { updateDraftBasicDataUseCase } from "../../features/procedure/application/update-draft-basic-data/update-draft-basic-data";
import { updateDraftBasicDataAction } from "../../features/procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ProcedureStatus } from "../../features/procedure/domain/procedure-status";
import { procedureRepository } from "../../features/procedure/infrastructure/procedure-repository";
import { answerStandardRegimeSubject } from "../../features/procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../features/procedure/tests/integration/procedure-testing-repository";
import { createProcedurePublicationAction } from "../../features/procedure-publication";

async function createDraftProcedureAsOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold?: boolean;
}): Promise<{ readonly organizationId: string; readonly procedureId: string }> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const createResult = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold ?? false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    return {
        organizationId: concedent.organizationId,
        procedureId: createResult.value.procedureId,
    };
}

describe("updateDraftBasicDataAction", () => {
    describe("success", () => {
        it("updates the basic data of a draft procedure in the officer's organization", async () => {
            // Arrange
            const updatedConcessionName = "Sunset Harbour Concession";
            const isSectorActivity = true;
            const isReservedConcession = false;
            const { procedureId } = await createDraftProcedureAsOfficer({
                organizationName: "Sunset Municipality",
                concedentName: "Sunset Roads Concedent",
                concessionName: "Sunset Initial Concession",
            });

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId,
                concessionName: updatedConcessionName,
                isSectorActivity,
                isReservedConcession,
            });

            // Assert
            expectSuccessResult(result);
            const persistedProcedure =
                await procedureTestingRepository.findById(procedureId);
            expect(persistedProcedure?.concessionName).toBe(
                updatedConcessionName,
            );
            expect(persistedProcedure?.isSectorActivity).toBe(isSectorActivity);
            expect(persistedProcedure?.isReservedConcession).toBe(
                isReservedConcession,
            );
        });

        it("propagates changed bound fields into the linked publication form without a manual draft save", async () => {
            // Arrange
            const updatedConcessionName = uniqueName(
                "Harbour Expansion Concession",
            );
            const updatedSubjectShortDescription = "S".repeat(80);
            const updatedEstimatedValueEur = 42_000_000;
            const updatedCpvMain = "45000000";
            const { procedureId } = await createDraftProcedureAsOfficer({
                organizationName: "PubSync Harbour Municipality",
                concedentName: "PubSync Harbour Roads Concedent",
                concessionName: "Harbour Initial Concession",
                isAboveEuropeanThreshold: true,
            });
            await answerStandardRegimeSubject(procedureId);
            const createFormResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createFormResult);

            // Act
            const result = await updateDraftBasicDataAction({
                procedureId,
                concessionName: updatedConcessionName,
                subjectShortDescription: updatedSubjectShortDescription,
                estimatedValueEur: updatedEstimatedValueEur,
                cpvMain: updatedCpvMain,
            });

            // Assert
            expectSuccessResult(result);
            const persistedForm =
                await procedureTestingRepository.findLinkedPublicationForm(
                    procedureId,
                );
            if (!persistedForm) {
                throw new Error("Expected a linked publication form.");
            }
            const values = (
                persistedForm.answers as unknown as PublicationFormAnswers
            ).values;
            expect(values["BT-21-Procedure#0"]).toBe(updatedConcessionName);
            expect(values["BT-24-Procedure#0"]).toBe(
                updatedSubjectShortDescription,
            );
            expect(values["BT-27-Procedure#0"]).toBe(
                String(updatedEstimatedValueEur),
            );
            expect(values["BT-262-Procedure#0"]).toBe(updatedCpvMain);
        });
    });

    describe("failure", () => {
        it("forbids an officer from managing a procedure of another organization and leaves it unchanged", async () => {
            // Arrange
            const ownerConcessionName = "Riverbank Initial Concession";
            const owner = await createDraftProcedureAsOfficer({
                organizationName: "Riverbank Municipality",
                concedentName: "Riverbank Roads Concedent",
                concessionName: ownerConcessionName,
            });
            await createConcedent({
                organizationName: "Foreign Municipality",
                concedentName: "Foreign Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateDraftBasicDataAction({
                    procedureId: owner.procedureId,
                    concessionName: "Foreign Updated Concession",
                    isSectorActivity: true,
                    isReservedConcession: true,
                }),
            ).rejects.toThrow();
            const persistedProcedure =
                await procedureTestingRepository.findById(owner.procedureId);
            expect(persistedProcedure?.concessionName).toBe(
                ownerConcessionName,
            );
        });

        // The conditional write the use case stands on, exercised directly: a
        // concurrent delete is the change it exists to catch, and it can only be
        // observed by moving the row between the caller's read and its write.
        it("refuses the write when the loaded draft was deleted before it applied", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedureAsOfficer({
                organizationName: "Staleford Municipality",
                concedentName: "Staleford Roads Concedent",
                concessionName: "Staleford Initial Concession",
            });
            const original = await procedureRepository.findById(procedureId);
            if (!original) {
                throw new Error("Expected the seeded draft to exist.");
            }
            await prisma.procedure.update({
                where: { id: procedureId },
                data: {
                    status: ProcedureStatus.Deleted,
                    deletedAt: new Date(),
                },
            });

            // Act
            const result = await updateDraftBasicDataUseCase(original, {
                procedureId,
                concessionName: "Staleford Updated Concession",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const stillDeleted =
                await procedureRepository.findById(procedureId);
            expect(stillDeleted?.status).toBe(ProcedureStatus.Deleted);
            expect(stillDeleted?.deletedAt).not.toBeNull();
        });
    });
});
