import { describe, expect, it } from "vitest";

import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    type PublicationFormAnswers,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
    validEmail,
    validPhoneNumber,
    validPostCode,
    validServiceName,
    validSettlementId,
    validWebsiteUrl,
} from "@/tests/integration/shared-initial-data-factory";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import { procedureTestingRepository } from "./procedure-testing-repository";

// Above the European threshold the subject decides which Official Journal
// notice the procedure opens on, so a notice is refused until it is answered.
const standardRegimeSubject = {
    concessionSubjectType: ConcessionSubjectType.Services,
    servicesSubTypes: [ServicesSubType.Business],
};

async function createProcedureForConcession(
    concessionName: string,
): Promise<string> {
    const createProcedureResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: true,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createProcedureResult);
    const { procedureId } = createProcedureResult.value;
    expectSuccessResult(
        await updateDraftBasicDataAction({
            procedureId,
            concessionName,
            ...standardRegimeSubject,
        }),
    );

    return procedureId;
}

async function findPersistedAnswers(
    procedureId: string,
): Promise<PublicationFormAnswers> {
    const persistedForm =
        await procedureTestingRepository.findLinkedPublicationForm(procedureId);

    return persistedForm?.answers as unknown as PublicationFormAnswers;
}

describe("createProcedurePublicationAction", () => {
    describe("success", () => {
        it("prefills the created publication form with the procedure's current bound values", async () => {
            // Arrange
            const concessionName = "Seaside Terminal Concession";
            const subjectShortDescription = "D".repeat(80);
            const estimatedValueEur = 18_500_000;
            const cpvMain = "45000000";
            const concedent = await createConcedent({
                organizationName: "PubPrefill Seaside Municipality",
                concedentName: "PubPrefill Seaside Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const createProcedureResult = await createProcedureAction({
                concessionName,
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);
            const { procedureId } = createProcedureResult.value;
            const updateResult = await updateDraftBasicDataAction({
                procedureId,
                concessionName,
                ...standardRegimeSubject,
                subjectShortDescription,
                estimatedValueEur,
                cpvMain,
            });
            expectSuccessResult(updateResult);

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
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
            const outline = await publicationFormService.getFormOutline(
                persistedForm.id,
            );
            expectSuccessResult(outline);
            expect(result.value.firstSectionId).toBe(
                outline.value.sections[0]?.id,
            );
            expect(values["BT-21-Procedure#0"]).toBe(concessionName);
            expect(values["BT-24-Procedure#0"]).toBe(subjectShortDescription);
            expect(values["BT-27-Procedure#0"]).toBe(String(estimatedValueEur));
            expect(values["BT-262-Procedure#0"]).toBe(cpvMain);
        });

        it("seeds the concedent and review-body organizations into the created publication form", async () => {
            // Arrange
            const organizationName = "PubSeed Lakeside Municipality";
            const { concedentId } = await createConcedent({
                organizationName,
                concedentName: "PubSeed Lakeside Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const procedureId = await createProcedureForConcession(
                "Lakeside Marina Concession",
            );

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const answers = await findPersistedAnswers(procedureId);
            expect(answers.values["BT-500-Organization-Company#0.0"]).toBe(
                organizationName,
            );
            expect(answers.values["BT-513-Organization-Company#0.0"]).toBe(
                settlements.getById(validSettlementId)?.name,
            );
            expect(answers.values["BT-512-Organization-Company#0.0"]).toBe(
                validPostCode,
            );
            expect(answers.values["BT-514-Organization-Company#0.0"]).toBe(
                "BGR",
            );
            expect(answers.values["BT-506-Organization-Company#0.0"]).toBe(
                validEmail,
            );
            expect(answers.values["BT-503-Organization-Company#0.0"]).toBe(
                validPhoneNumber,
            );
            expect(answers.values["BT-505-Organization-Company#0.0"]).toBe(
                validWebsiteUrl,
            );
            expect(answers.values["BT-500-Organization-TouchPoint#0.0.0"]).toBe(
                validServiceName,
            );
            expect(answers.values["BT-512-Organization-TouchPoint#0.0.0"]).toBe(
                validPostCode,
            );
            expect(answers.values["BT-506-Organization-TouchPoint#0.0.0"]).toBe(
                validEmail,
            );
            expect(answers.values["BT-503-Organization-TouchPoint#0.0.0"]).toBe(
                validPhoneNumber,
            );
            expect(answers.values["BT-500-Organization-Company#0.1"]).toBe(
                "Комисия за защита на конкуренцията",
            );
            expect(answers.values["BT-513-Organization-Company#0.1"]).toBe(
                "София",
            );
            expect(answers.values["BT-512-Organization-Company#0.1"]).toBe(
                "1000",
            );
            expect(answers.values["BT-506-Organization-Company#0.1"]).toBe(
                "cpcadmin@cpc.bg",
            );
            expect(answers.values["OPT-300-Procedure-Buyer#0.0"]).toBe(
                "ORG-0001",
            );
            expect(answers.values["BT-11-Procedure-Buyer#0.0"]).toBe("body-pl");
            expect(answers.values["BT-740-Procedure-Buyer#0.0"]).toBe(
                "cont-ent",
            );
            expect(answers.values["OPT-301-Lot-ReviewOrg#0.0"]).toBe(
                "ORG-0002",
            );
            expect(answers.values["OPT-301-Lot-ReviewInfo#0.0"]).toBe(
                "ORG-0001",
            );
            expect(answers.values["OPT-301-Lot-AddInfo#0.0"]).toBe("TPO-0001");
            expect(answers.repeatableInstances["GR-Organisations#0"]).toBe(2);
        });

        // The register's own object location is a fact the app owns, so both
        // the lot-level and the procedure-level place-of-performance groups
        // are bound from it, not left to the author as free text.
        it("binds the procedure's own object location onto both place-of-performance groups", async () => {
            // Arrange
            const settlement = settlements.all[0];
            const concessionName = "PlaceOfPerformance Marina Concession";
            const concedent = await createConcedent({
                organizationName: "PubPlaceOfPerformance Municipality",
                concedentName: "PubPlaceOfPerformance Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const procedureId =
                await createProcedureForConcession(concessionName);
            const updateResult = await updateDraftBasicDataAction({
                procedureId,
                concessionName,
                objectSettlement: settlement.id,
                objectMunicipality: settlement.municipalityId,
                objectNutsCode: nutsCodes.all[0].id,
            });
            expectSuccessResult(updateResult);

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const answers = await findPersistedAnswers(procedureId);
            expect(answers.values["BT-5131-Procedure#0.0"]).toBe(
                settlement.name,
            );
            expect(answers.values["BT-5131-Lot#0.0.0"]).toBe(settlement.name);
        });

        it("returns the existing publication and keeps the originally seeded values when called again", async () => {
            // Arrange
            const updatedPostCode = "2000";
            const { concedentId } = await createConcedent({
                organizationName: "PubReseed Harborview Municipality",
                concedentName: "PubReseed Harborview Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedentId);
            const procedureId = await createProcedureForConcession(
                "Harborview Port Concession",
            );
            const firstResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(firstResult);
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
            });

            // Act
            const secondResult = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(secondResult);
            expect(secondResult.value.procedurePublicationId).toBe(
                firstResult.value.procedurePublicationId,
            );
            const answers = await findPersistedAnswers(procedureId);
            expect(answers.values["BT-512-Organization-Company#0.0"]).toBe(
                validPostCode,
            );
        });
    });
});
