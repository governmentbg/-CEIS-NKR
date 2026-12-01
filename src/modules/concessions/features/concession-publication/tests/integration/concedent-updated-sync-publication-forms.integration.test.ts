import { describe, expect, it } from "vitest";

import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import { ConcedentUpdatedEvent } from "@/modules/core/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
    validPostCode,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createSpecialLawConcession } from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { ConcedentUpdatedSyncPublicationForms } from "../../application/domain-event-handlers/concedent-updated-sync-publication-forms";

async function createSyncConcedent(label: string): Promise<{
    readonly concedentId: string;
    readonly organizationId: string;
    readonly organizationName: string;
}> {
    const organizationName = uniqueName(`${label} Municipality`);
    const { concedentId, organizationId } = await createConcedent({
        organizationName,
        concedentName: uniqueName(`${label} Concedent`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });

    return { concedentId, organizationId, organizationName };
}

async function createOpenLotPublicationForm(
    organizationId: string,
    law: SpecialConcessionLaw,
    concessionName: string,
): Promise<string> {
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law,
        concessionName,
    });
    const createResult = await createConcessionPublicationAction({
        concessionId,
    });
    expectSuccessResult(createResult);

    const link = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: createResult.value.concessionPublicationId },
        select: { publicationFormId: true },
    });

    return link.publicationFormId;
}

async function findPersistedAnswers(
    publicationFormId: string,
): Promise<PublicationFormAnswers> {
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { answers: true },
    });

    return form.answers as unknown as PublicationFormAnswers;
}

describe("ConcedentUpdatedSyncPublicationForms", () => {
    describe("success", () => {
        it("updates the concedent contact values in every linked draft open-lot form", async () => {
            // Arrange
            const updatedPostCode = "2000";
            const updatedEmail = "concession-sync-updated@example.test";
            const updatedFaxNumber = "+35929876543";
            const { concedentId, organizationId, organizationName } =
                await createSyncConcedent("ConcSyncForms");
            await fillConcedentContactDetails(concedentId);
            const zpbPublicationFormId = await createOpenLotPublicationForm(
                organizationId,
                ConcessionLaw.Zpb,
                uniqueName("ConcSyncForms Концесия за добив"),
            );
            const zvPublicationFormId = await createOpenLotPublicationForm(
                organizationId,
                ConcessionLaw.Zv,
                uniqueName("ConcSyncForms Концесия за минерална вода"),
            );
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
                email: updatedEmail,
                faxNumber: updatedFaxNumber,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const zpbAnswers = await findPersistedAnswers(zpbPublicationFormId);
            expect(
                zpbAnswers.values[
                    answerKey("contractSigningAuthority.address.postalCode")
                ],
            ).toBe(updatedPostCode);
            expect(
                zpbAnswers.values[answerKey("contractSigningAuthority.email")],
            ).toBe(updatedEmail);
            expect(
                zpbAnswers.values[answerKey("contractSigningAuthority.fax")],
            ).toBe(updatedFaxNumber);
            const zvAnswers = await findPersistedAnswers(zvPublicationFormId);
            expect(
                zvAnswers.values[
                    answerKey("contractSigningAuthority.address.postalCode")
                ],
            ).toBe(updatedPostCode);
            expect(
                zvAnswers.values[answerKey("contractSigningAuthority.email")],
            ).toBe(updatedEmail);
            expect(zvAnswers.values[answerKey("grantor.municipality")]).toBe(
                organizationName,
            );
        });

        it("removes a concedent contact value cleared in the profile", async () => {
            // Arrange
            const initialFaxNumber = "+35921113333";
            const { concedentId, organizationId } =
                await createSyncConcedent("ConcSyncClear");
            await fillConcedentContactDetails(concedentId, {
                faxNumber: initialFaxNumber,
            });
            const publicationFormId = await createOpenLotPublicationForm(
                organizationId,
                ConcessionLaw.Zpb,
                uniqueName("ConcSyncClear Концесия за добив"),
            );
            await fillConcedentContactDetails(concedentId);

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const answers = await findPersistedAnswers(publicationFormId);
            expect(
                answers.values[answerKey("contractSigningAuthority.fax")],
            ).toBeUndefined();
            expect(
                answers.values[
                    answerKey("contractSigningAuthority.address.postalCode")
                ],
            ).toBe(validPostCode);
        });

        it("leaves the open-lot forms of other organizations untouched", async () => {
            // Arrange
            const bystander = await createSyncConcedent("ConcSyncBystander");
            await fillConcedentContactDetails(bystander.concedentId);
            const bystanderPublicationFormId =
                await createOpenLotPublicationForm(
                    bystander.organizationId,
                    ConcessionLaw.Zpb,
                    uniqueName("ConcSyncBystander Концесия за добив"),
                );

            const updatedPostCode = "3000";
            const { concedentId, organizationId } =
                await createSyncConcedent("ConcSyncUpdating");
            await fillConcedentContactDetails(concedentId);
            const updatedPublicationFormId = await createOpenLotPublicationForm(
                organizationId,
                ConcessionLaw.Zpb,
                uniqueName("ConcSyncUpdating Концесия за добив"),
            );
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const updatedAnswers = await findPersistedAnswers(
                updatedPublicationFormId,
            );
            expect(
                updatedAnswers.values[
                    answerKey("contractSigningAuthority.address.postalCode")
                ],
            ).toBe(updatedPostCode);
            const bystanderAnswers = await findPersistedAnswers(
                bystanderPublicationFormId,
            );
            expect(
                bystanderAnswers.values[
                    answerKey("contractSigningAuthority.address.postalCode")
                ],
            ).toBe(validPostCode);
        });
    });
});
