import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    buildConcessionBasicDataInput,
    completeZkConcessionData,
    createConcessionAmendment,
    createConcessionOfficer,
    forceOpenConcession,
    markConcessionPublicationPublished,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAction } from "../../../concession/application/create-concession/create-concession.action";
import { updateConcessionBasicDataAction } from "../../../concession/application/update-concession-basic-data/update-concession-basic-data.action";
import { ConcessionServicesSubType } from "../../../concession/domain/concession-subject-sub-type";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import { createConcessionPublicationAction } from "../../application/create-concession-publication/create-concession-publication.action";
import { deleteConcessionAwardNoticeAction } from "../../application/delete-concession-award-notice/delete-concession-award-notice.action";
import { getConcessionPublicationList } from "../../application/get-concession-publication-list/get-concession-publication-list";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

const socialOnlySubTypes: readonly ConcessionServicesSubType[] = [
    ConcessionServicesSubType.SocialAnnex3,
];
const mixedSubTypes: readonly ConcessionServicesSubType[] = [
    ConcessionServicesSubType.SocialAnnex3,
    ConcessionServicesSubType.Business,
];
const businessOnlySubTypes: readonly ConcessionServicesSubType[] = [
    ConcessionServicesSubType.Business,
];

const lightRegimeSet = [
    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
];
const standardRegimeSet = [
    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
    ConcessionPublicationFormKey.TedAwardNotice,
];

interface AwardRow {
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
}

function servicesSubject(
    servicesSubTypes: readonly ConcessionServicesSubType[],
) {
    return {
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [...servicesSubTypes],
    };
}

async function saveServicesSubTypes(
    concessionId: string,
    servicesSubTypes: readonly ConcessionServicesSubType[],
) {
    return updateConcessionBasicDataAction(
        buildConcessionBasicDataInput(await readConcession(concessionId), {
            subject: servicesSubject(servicesSubTypes),
        }),
    );
}

async function createAnnex4Concession({
    label,
    isAboveEuropeanThreshold,
    servicesSubTypes,
}: {
    readonly label: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly servicesSubTypes: readonly ConcessionServicesSubType[];
}): Promise<{ readonly concessionId: string }> {
    await createConcessionOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const createResult = await createConcessionAction({
        kind: "zkAnnex4Exception",
        isAboveEuropeanThreshold,
        concessionName: uniqueName(`${label} Концесия по Приложение № 4`),
    });
    expectSuccessResult(createResult);
    const { concessionId } = createResult.value;

    await completeZkConcessionData({ concessionId });
    expectSuccessResult(
        await saveServicesSubTypes(concessionId, servicesSubTypes),
    );

    return { concessionId };
}

async function findAwardRows(concessionId: string): Promise<AwardRow[]> {
    const rows = await prisma.concessionPublication.findMany({
        where: {
            concessionId,
            kind: ConcessionPublicationKind.AwardNotice,
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, publicationFormId: true, formKey: true },
    });

    return rows.map((row) => ({
        concessionPublicationId: row.id,
        publicationFormId: row.publicationFormId,
        formKey: row.formKey,
    }));
}

function requireRow(rows: readonly AwardRow[], formKey: string): AwardRow {
    const row = rows.find((candidate) => candidate.formKey === formKey);
    if (!row) {
        throw new Error(`Expected a ${formKey} row.`);
    }

    return row;
}

async function countForms(publicationFormIds: readonly string[]) {
    return prisma.publicationForm.count({
        where: { id: { in: [...publicationFormIds] } },
    });
}

async function createMintedSet({
    label,
    servicesSubTypes,
    regime,
}: {
    readonly label: string;
    readonly servicesSubTypes: readonly ConcessionServicesSubType[];
    readonly regime?: ConcessionNoticeRegime;
}): Promise<{ readonly concessionId: string; readonly rows: AwardRow[] }> {
    const { concessionId } = await createAnnex4Concession({
        label,
        isAboveEuropeanThreshold: true,
        servicesSubTypes,
    });
    expectSuccessResult(
        await createConcessionPublicationAction({ concessionId, regime }),
    );

    return { concessionId, rows: await findAwardRows(concessionId) };
}

describe("createConcessionPublicationAction", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("mints the Формуляр beside the light-regime TED notice for an Annex 4 concession above the threshold made only of social services", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "LightOnlySocial",
                isAboveEuropeanThreshold: true,
                servicesSubTypes: socialOnlySubTypes,
            });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const rows = await findAwardRows(concessionId);
            expect(rows.map((row) => row.formKey)).toEqual(lightRegimeSet);
            expect(result.value.concessionPublicationId).toBe(
                rows[0]?.concessionPublicationId,
            );
            const listResult = await getConcessionPublicationList(concessionId);
            expectSuccessResult(listResult);
            expect(listResult.value.formAvailability).toEqual({
                kind: "available",
                formKeys: lightRegimeSet,
            });
            expect(
                listResult.value.publications.map((item) => item.isDeletable),
            ).toEqual([true, true]);
        });

        it("asks for the regime of a mixed subject with no opening notice to preselect, and mints the standard set for the chosen one", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "LightMixedStandard",
                isAboveEuropeanThreshold: true,
                servicesSubTypes: mixedSubTypes,
            });
            const regime = ConcessionNoticeRegime.Standard;

            // Act
            const listResult = await getConcessionPublicationList(concessionId);
            const result = await createConcessionPublicationAction({
                concessionId,
                regime,
            });

            // Assert
            expectSuccessResult(listResult);
            expect(listResult.value.formAvailability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: standardRegimeSet,
                    light: lightRegimeSet,
                },
            });
            expect(listResult.value.openingNoticeRegime).toBeNull();
            expectSuccessResult(result);
            const rows = await findAwardRows(concessionId);
            expect(rows.map((row) => row.formKey)).toEqual(standardRegimeSet);
        });
    });

    describe("failure", () => {
        it("refuses to mint the award set of a mixed subject above the threshold without a regime", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "LightMixedNoRegime",
                isAboveEuropeanThreshold: true,
                servicesSubTypes: mixedSubTypes,
            });

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
            expect(await findAwardRows(concessionId)).toHaveLength(0);
        });
    });
});

describe("deleteConcessionAwardNoticeAction", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("removes the drafted set with its forms, logs the deletion and frees the services sub-types", async () => {
            // Arrange
            const { concessionId, rows } = await createMintedSet({
                label: "LightDelete",
                servicesSubTypes: socialOnlySubTypes,
            });
            const publicationFormIds = rows.map((row) => row.publicationFormId);
            expect(await countForms(publicationFormIds)).toBe(rows.length);

            // Act
            const result = await deleteConcessionAwardNoticeAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(await findAwardRows(concessionId)).toHaveLength(0);
            expect(await countForms(publicationFormIds)).toBe(0);
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteConcessionAwardNotice,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                );
            expect(logEntry?.context).toMatchObject({
                concessionPublicationIds: rows.map(
                    (row) => row.concessionPublicationId,
                ),
                formKeys: lightRegimeSet,
            });
            expectSuccessResult(
                await saveServicesSubTypes(concessionId, businessOnlySubTypes),
            );
            expect(
                (await readConcession(concessionId)).servicesSubTypes,
            ).toEqual(businessOnlySubTypes);
        });
    });

    describe("failure", () => {
        it("refuses the set once its TED notice is submitted", async () => {
            // Arrange
            const { concessionId, rows } = await createMintedSet({
                label: "LightDeleteSubmitted",
                servicesSubTypes: socialOnlySubTypes,
            });
            const tedNotice = requireRow(
                rows,
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
            );
            await prisma.publicationForm.update({
                where: { id: tedNotice.publicationFormId },
                data: { status: PublicationFormStatus.Submitted },
            });

            // Act
            const result = await deleteConcessionAwardNoticeAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeNotDeletable,
            );
            expect(await findAwardRows(concessionId)).toEqual(rows);
            const listResult = await getConcessionPublicationList(concessionId);
            expectSuccessResult(listResult);
            expect(
                listResult.value.publications.map((item) => item.isDeletable),
            ).toEqual([false, false]);
        });
    });
});

describe("updateConcessionBasicDataAction", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("keeps the services sub-types editable below the threshold while the Формуляр is drafted", async () => {
            // Arrange
            const { concessionId } = await createAnnex4Concession({
                label: "LightBelowEditable",
                isAboveEuropeanThreshold: false,
                servicesSubTypes: socialOnlySubTypes,
            });
            expectSuccessResult(
                await createConcessionPublicationAction({ concessionId }),
            );
            expect(
                (await findAwardRows(concessionId)).map((row) => row.formKey),
            ).toEqual([
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ]);

            // Act
            const result = await saveServicesSubTypes(
                concessionId,
                businessOnlySubTypes,
            );

            // Assert
            expectSuccessResult(result);
            expect(
                (await readConcession(concessionId)).servicesSubTypes,
            ).toEqual(businessOnlySubTypes);
        });

        it("accepts the unchanged subject above the threshold while the award set exists", async () => {
            // Arrange
            const { concessionId } = await createMintedSet({
                label: "LightLockedUnchanged",
                servicesSubTypes: socialOnlySubTypes,
            });

            // Act
            const result = await saveServicesSubTypes(
                concessionId,
                socialOnlySubTypes,
            );

            // Assert
            expectSuccessResult(result);
            expect(
                (await readConcession(concessionId)).servicesSubTypes,
            ).toEqual(socialOnlySubTypes);
        });
    });

    describe("failure", () => {
        it("refuses a change to the services sub-types above the threshold while the award set exists", async () => {
            // Arrange
            const { concessionId } = await createMintedSet({
                label: "LightLockedChanged",
                servicesSubTypes: socialOnlySubTypes,
            });

            // Act
            const result = await saveServicesSubTypes(
                concessionId,
                mixedSubTypes,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.subjectLockedByAwardNotice,
            );
            expect(
                (await readConcession(concessionId)).servicesSubTypes,
            ).toEqual(socialOnlySubTypes);
        });

        it("refuses a change to the services sub-types of an amendment whose Annex 4 original above the threshold has its award set published", async () => {
            // Arrange
            const { concessionId, rows } = await createMintedSet({
                label: "LightLockedAmendment",
                servicesSubTypes: socialOnlySubTypes,
            });
            await forceOpenConcession({ concessionId });
            for (const row of rows) {
                await markConcessionPublicationPublished({
                    concessionPublicationId: row.concessionPublicationId,
                });
            }
            const { amendmentId } = await createConcessionAmendment({
                concessionId,
            });

            // Act
            const result = await saveServicesSubTypes(
                amendmentId,
                businessOnlySubTypes,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.subjectLockedByAwardNotice,
            );
            expect(
                (await readConcession(amendmentId)).servicesSubTypes,
            ).toEqual(socialOnlySubTypes);
            expect(await findAwardRows(amendmentId)).toHaveLength(0);
        });
    });
});
