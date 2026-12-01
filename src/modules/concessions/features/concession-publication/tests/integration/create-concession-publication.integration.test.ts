import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    executeInTransaction,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import {
    answerKey,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { getConcessionPublicationList } from "../../application/get-concession-publication-list/get-concession-publication-list";
import { ConcessionPublication } from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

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

describe("createConcessionPublicationAction", () => {
    describe("success", () => {
        it("mints one award notice on the TED subtype-32 form for an above-threshold ЗК concession", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("CanCreate");

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const links =
                await concessionPublicationReadOnlyRepository.findAllByConcessionId(
                    concessionId,
                );
            expect(links).toHaveLength(1);
            expect(links[0]?.id).toBe(result.value.concessionPublicationId);
            expect(links[0]?.kind).toBe(ConcessionPublicationKind.AwardNotice);

            const outline = await publicationFormService.getFormOutline(
                links[0]?.publicationFormId ?? "",
            );
            expectSuccessResult(outline);
            expect(result.value.firstSectionId).toBe(
                outline.value.sections[0]?.id,
            );
            expect(outline.value.formKey).toBe(
                ConcessionPublicationFormKey.TedAwardNotice,
            );
            expect(outline.value.sections.length).toBeGreaterThan(0);

            // A drafted award notice may be given up until a form of its set
            // leaves ReadyToSubmit, which is the way back out of the regime its
            // form key fixed (docs/adr/0032).
            const listResult = await getConcessionPublicationList(concessionId);
            expectSuccessResult(listResult);
            expect(listResult.value.publications).toHaveLength(1);
            expect(listResult.value.publications[0]?.isDeletable).toBe(true);
        });

        // The concession has room for exactly one award notice, so a second
        // create is the same notice rather than a new one — which is what keeps a
        // double-clicked button from racing the partial unique index.
        it("returns the existing award notice when one already exists", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("CanIdempotent");
            const firstResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(firstResult);

            // Act
            const secondResult = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(secondResult);
            expect(secondResult.value.concessionPublicationId).toBe(
                firstResult.value.concessionPublicationId,
            );
            const links =
                await concessionPublicationReadOnlyRepository.findAllByConcessionId(
                    concessionId,
                );
            expect(links).toHaveLength(1);
        });

        // The day a definition registers, the routing flips from notImplemented
        // to available with no change to this module — the ЗВ definition landed
        // with increment ② of ADR 0014, so its create affordance is lit.
        it("mints the ЗВ open-lot Формуляр for a ЗВ concession, whose definition now registers", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("CanZv Municipality"),
                concedentName: uniqueName("CanZv Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: concedent.organizationId,
                law: ConcessionLaw.Zv,
                concessionName: uniqueName("CanZv Concession"),
            });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const links =
                await concessionPublicationReadOnlyRepository.findAllByConcessionId(
                    concessionId,
                );
            expect(links).toHaveLength(1);
            const listResult = await getConcessionPublicationList(concessionId);
            expectSuccessResult(listResult);
            expect(listResult.value.formAvailability).toEqual({
                kind: "available",
                formKeys: [ConcessionPublicationFormKey.BgZvOpenConcessionLot],
            });
        });

        it("synchronizes the bound concession values into the new notice", async () => {
            // Arrange
            const concessionName = uniqueName("CanBound Concession");
            const concedent = await createConcedent({
                organizationName: uniqueName("CanBound Municipality"),
                concedentName: uniqueName("CanBound Concedent"),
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
                concessionName,
            });
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            const links =
                await concessionPublicationReadOnlyRepository.findAllByConcessionId(
                    concessionId,
                );

            // Act
            const editing = await publicationFormService.getFormForEditing(
                links[0]?.publicationFormId ?? "",
            );

            // Assert
            expectSuccessResult(editing);
            expect(Object.values(editing.value.model.answers.values)).toContain(
                concessionName,
            );
        });

        // The register's own place-of-performance sites are a fact the app
        // owns, so the award notice's procedure-level place-of-performance
        // group is bound from the concession's basic data the same way the
        // lot's group is, rather than seeded once from the procedure's own
        // concession notice.
        it("binds the register's own place-of-performance sites onto the award notice", async () => {
            // Arrange
            const settlement = settlements.all[0];
            const concedent = await createConcedent({
                organizationName: uniqueName(
                    "CanPlaceOfPerformance Municipality",
                ),
                concedentName: uniqueName("CanPlaceOfPerformance Concedent"),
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
                concessionName: uniqueName("CanPlaceOfPerformance Concession"),
                placesOfPerformance: [
                    {
                        settlement: settlement.id,
                        municipality: settlement.municipalityId,
                        nutsCode: nutsCodes.all[0].id,
                    },
                ],
            });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const editing = await publicationFormService.getFormForEditing(
                result.value.publicationFormId,
            );
            expectSuccessResult(editing);
            expect(
                editing.value.model.answers.values[
                    answerKey("BT-5131-Procedure", "0.0")
                ],
            ).toBe(settlement.name);
        });
    });

    describe("failure", () => {
        it("refuses a second award notice row for the same concession", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("CanSecond");
            const createResult = await createConcessionPublicationAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            const secondLinkResult = ConcessionPublication.create({
                concessionId,
                publicationFormId: createUuid(),
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: [ConcessionNoticeRegime.Standard],
            });
            expectSuccessResult(secondLinkResult);

            // Act
            const error = await executeInTransaction(() =>
                concessionPublicationRepository.create(secondLinkResult.value),
            ).catch((thrown: unknown) => thrown);

            // Assert — the partial unique index, not the use case, is what makes
            // one-award-notice-per-concession a fact about the database, so the
            // assertion names that index rather than accepting any database
            // error: an unrelated constraint must not satisfy this test.
            expect(isUniqueConstraintViolation(error)).toBe(true);
            expect(JSON.stringify(error)).toContain(
                "concession_publication_award_notice_key",
            );
        });

        it("forbids an officer from creating an award notice in another organization", async () => {
            // Arrange
            const { concessionId } =
                await createAboveThresholdConcession("CanForeign");
            await createConcedent({
                organizationName: uniqueName("CanForeign Other Municipality"),
                concedentName: uniqueName("CanForeign Other Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createConcessionPublicationAction({ concessionId }),
            ).rejects.toThrow();
        });
    });
});
