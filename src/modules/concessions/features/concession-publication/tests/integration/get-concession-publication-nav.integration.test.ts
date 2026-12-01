import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    specialLawConcessionCoordinates,
} from "../../../../tests/integration/concession-initial-data-factory";
import { updateSpecialLawConcessionBasicDataAction } from "../../../concession";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { getConcessionPublicationView } from "../../application/get-concession-publication/get-concession-publication";
import { getConcessionPublicationNav } from "../../application/get-concession-publication-nav/get-concession-publication-nav";

async function createAboveThresholdConcession(label: string): Promise<{
    readonly concessionId: string;
    readonly organizationId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: concedent.organizationId,
        isAboveEuropeanThreshold: true,
        concessionName: uniqueName(`${label} Concession`),
    });

    return { concessionId, organizationId: concedent.organizationId };
}

describe("getConcessionPublicationNav", () => {
    describe("success", () => {
        it("returns an empty list for a concession without an award notice", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("NavEmpty");

            // Act
            const nav = await getConcessionPublicationNav(concessionId);

            // Assert
            expect(nav).toHaveLength(0);
        });

        it("lists the visible top-level sections of a created award notice", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("NavSections");
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);

            // Act
            const nav = await getConcessionPublicationNav(concessionId);

            // Assert
            expect(nav).toHaveLength(1);
            expect(nav[0]?.publicationId).toBe(
                createResult.value.concessionPublicationId,
            );
            expect(nav[0]?.isAvailable).toBe(true);
            const sectionIds = nav[0]?.sections.map((section) => section.id);
            expect(sectionIds?.length).toBeGreaterThan(0);
            expect(sectionIds).not.toContain("GR-Change");
        });
    });

    describe("failure", () => {
        // The workspace layout calls this before any page has authorized, so the
        // read authorizes on its own rather than trusting its caller.
        it("forbids an officer from reading the publication nav of another organization", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("NavForeign");
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            await createConcedent({
                organizationName: uniqueName("NavForeign Other Municipality"),
                concedentName: uniqueName("NavForeign Other Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getConcessionPublicationNav(concessionId),
            ).rejects.toThrow();
        });
    });
});

describe("getConcessionPublicationView", () => {
    describe("success", () => {
        it("returns the form model of the concession's own award notice", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("ViewOwn");
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            const { concessionPublicationId } = createResult.value;

            // Act
            const result = await getConcessionPublicationView(
                concessionId,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication?.concessionPublicationId).toBe(
                concessionPublicationId,
            );
            expect(
                result.value.publication?.model.schema.sections.length,
            ).toBeGreaterThan(0);
        });

        // An amendment's publication page lists the original's notice history,
        // so the notice must resolve under the amendment's id — and against the
        // original's data, because bound values overlay the stored answers and
        // the amendment's draft edits must not leak into a notice it reads.
        it("returns the original's notice with the original's bound values when read through its amendment", async () => {
            // Arrange
            const originalConcessionName = uniqueName(
                "ViewAmendment Концесия за морски плаж",
            );
            const amendedConcessionName = uniqueName(
                "ViewAmendment Изменена концесия за морски плаж",
            );
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("ViewAmendment Municipality"),
                concedentName: uniqueName("ViewAmendment Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zuchk,
                concessionName: originalConcessionName,
            });
            await completeSpecialLawConcessionData({ concessionId });
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            const { concessionPublicationId } = createResult.value;
            await forceOpenConcession({ concessionId });
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            expectSuccessResult(
                await updateSpecialLawConcessionBasicDataAction({
                    concessionId: amendmentId,
                    concessionName: amendedConcessionName,
                    concedentName: "Кмет на община Тестово",
                    ...specialLawConcessionCoordinates,
                }),
            );

            // Act
            const result = await getConcessionPublicationView(
                amendmentId,
                concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.id).toBe(amendmentId);
            expect(result.value.publication?.concessionPublicationId).toBe(
                concessionPublicationId,
            );
            expect(
                result.value.publication?.model.answers.values[
                    answerKey("concessionName")
                ],
            ).toBe(originalConcessionName);
        });

        // The section page renders nothing when the view reports no publication,
        // so this is what stops one concession's notice appearing inside
        // another's shell.
        it("reports no publication for a notice belonging to another concession", async () => {
            // Arrange
            const owner = await createAboveThresholdConcession("ViewOwner");
            const createResult = await createConcessionPublicationAction({
                concessionId: owner.concessionId,
            });
            expectSuccessResult(createResult);
            const { concessionId: otherConcessionId } =
                await createProcedureBornConcession({
                    concedentOrganizationId: owner.organizationId,
                    isAboveEuropeanThreshold: true,
                    concessionName: uniqueName("ViewOther Concession"),
                });

            // Act
            const result = await getConcessionPublicationView(
                otherConcessionId,
                createResult.value.concessionPublicationId,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.publication).toBeNull();
        });
    });
});
