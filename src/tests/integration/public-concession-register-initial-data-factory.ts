import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { nutsCodes } from "@/building-blocks/domain/nomenclatures";
import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";

import { ConcessionStatus } from "../../modules/concessions/features/concession/domain/concession-status";
import { ConcessionSubjectType } from "../../modules/concessions/features/concession/domain/concession-subject-type";
import {
    ConcessionPublication,
    type ConcessionPublicationRoutingCase,
} from "../../modules/concessions/features/concession-publication/domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../modules/concessions/features/concession-publication/domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../modules/concessions/features/concession-publication/domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../modules/concessions/features/concession-publication/domain/concession-publication-status";
import { concessionPublicationRepository } from "../../modules/concessions/features/concession-publication/infrastructure/concession-publication-repository";
import {
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../modules/concessions/tests/integration/concession-initial-data-factory";

// Fixtures for the public concessions register, which reads across the
// concessions, concedent and organization modules at once. They live outside
// `src/modules` because they span modules that may not import each other — the
// same reason public-procedure-register-initial-data-factory does.

export {
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../modules/concessions/tests/integration/concession-initial-data-factory";
export { createOriginProcedure } from "./origin-procedure-initial-data-factory";
// Re-exported so a spec states the status and subject it arranges without
// reaching into the concessions module itself, which its own module may not do.
export { ConcessionStatus, ConcessionSubjectType };

// The routing case whose award notice lands on each form key, so a fixture that
// picks a key states the law and threshold `ConcessionPublication.create`
// re-runs the routing with.
const awardNoticeRoutingCasesByFormKey: Readonly<
    Partial<
        Record<ConcessionPublicationFormKey, ConcessionPublicationRoutingCase>
    >
> = {
    [ConcessionPublicationFormKey.TedAwardNotice]: {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        isAboveEuropeanThreshold: true,
        regimes: [ConcessionNoticeRegime.Standard],
    },
    [ConcessionPublicationFormKey.BgZkAwardNotice]: {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        isAboveEuropeanThreshold: false,
        regimes: [ConcessionNoticeRegime.Standard],
    },
    [ConcessionPublicationFormKey.BgZuchkAwardNotice]: {
        law: ConcessionLaw.Zuchk,
    },
    [ConcessionPublicationFormKey.BgZpbOpenConcessionLot]: {
        law: ConcessionLaw.Zpb,
    },
    [ConcessionPublicationFormKey.BgZvOpenConcessionLot]: {
        law: ConcessionLaw.Zv,
    },
};

function toAwardNoticeRoutingCase(
    formKey: ConcessionPublicationFormKey,
): ConcessionPublicationRoutingCase {
    const routingCase = awardNoticeRoutingCasesByFormKey[formKey];
    if (!routingCase) {
        throw new Error(`No award notice routing case for ${formKey}.`);
    }

    return routingCase;
}

/**
 * The published award notice the register is rooted at. Without it a concession
 * is invisible no matter what status it holds, because `publishedAt` — the
 * opening date the list sorts and filters by — lives only here.
 */
export async function publishConcessionAwardNotice(options: {
    readonly concessionId: string;
    readonly publishedAt: Date;
    readonly formKey?: ConcessionPublicationFormKey;
    readonly routingCase?: ConcessionPublicationRoutingCase;
}): Promise<{ readonly concessionPublicationId: string }> {
    const formKey =
        options.formKey ?? ConcessionPublicationFormKey.BgZkAwardNotice;
    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId: createUuid(),
        formKey,
        ...(options.routingCase ?? toAwardNoticeRoutingCase(formKey)),
    });
    expectSuccessResult(createResult);

    const publication = createResult.value;
    await executeInTransaction(() =>
        concessionPublicationRepository.create(publication),
    );

    publication.syncStatus(
        ConcessionPublicationStatus.Published,
        options.publishedAt,
    );
    await executeInTransaction(() =>
        concessionPublicationRepository.update(publication),
    );

    return { concessionPublicationId: publication.id };
}

/** Leaves the award notice in draft, so its concession stays out of the register. */
export async function attachDraftConcessionAwardNotice(options: {
    readonly concessionId: string;
}): Promise<void> {
    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId: createUuid(),
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        isAboveEuropeanThreshold: false,
        regimes: [ConcessionNoticeRegime.Standard],
    });
    expectSuccessResult(createResult);

    await executeInTransaction(() =>
        concessionPublicationRepository.create(createResult.value),
    );
}

/**
 * A concession opened and carrying a published award notice — the shape every
 * register row has. The fields the register filters by are stamped directly:
 * they are set through the publication form in production, whose own specs
 * cover that path, and restating it here would bury what each case is about.
 *
 * The concedent names the concession states are seeded from the current
 * profiles, as production seeds them.
 */
export async function createRegisteredConcession(options: {
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    readonly openedAt: Date;
    readonly sequence: number;
    readonly concedentType?: ConcedentType;
    readonly procedureId?: string;
    readonly procedurePublicationNumber?: string;
    readonly jointConcedentOrganizationIds?: readonly string[];
    readonly isAboveEuropeanThreshold?: boolean | null;
    readonly concessionSubjectType?: ConcessionSubjectType;
    readonly law?: ConcessionLaw;
    readonly concessionaireName?: string | null;
    readonly placesOfPerformance?: readonly {
        readonly settlement: string;
        readonly municipality: string;
    }[];
    readonly contractSignedOn?: Date | null;
    readonly contractStartsOn?: Date | null;
    readonly terminatedOn?: Date | null;
    readonly status?: ConcessionStatus;
    readonly isAnnex4Exception?: boolean;
}): Promise<{
    readonly concessionId: string;
    readonly publicationNumber: string;
}> {
    const jointConcedentOrganizationIds =
        options.jointConcedentOrganizationIds ?? [];
    const profileNames = await findProfileConcedentNames([
        options.concedentOrganizationId,
        ...jointConcedentOrganizationIds,
    ]);

    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: options.concedentOrganizationId,
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold ?? false,
        procedureId: options.procedureId,
        concedentName: profileNames.get(options.concedentOrganizationId),
        jointConcedents: jointConcedentOrganizationIds.map(
            (organizationId) => ({
                organizationId,
                concedentName: profileNames.get(organizationId) ?? "",
            }),
        ),
    });

    await forceOpenConcession({
        concessionId,
        concedentType: options.concedentType ?? ConcedentType.Municipal,
        sequence: options.sequence,
        publishedAt: options.openedAt,
    });

    // A terminated concession must carry its termination date: the schema states
    // the pair as a CHECK, so setting one without the other is rejected.
    const terminatedOn =
        options.status === ConcessionStatus.Terminated
            ? (options.terminatedOn ?? options.openedAt)
            : (options.terminatedOn ?? null);

    await prisma.concession.update({
        where: { id: concessionId },
        data: {
            ...(options.status ? { status: options.status } : {}),
            ...(options.law ? { law: options.law } : {}),
            ...(options.procedurePublicationNumber === undefined
                ? {}
                : {
                      procedurePublicationNumber:
                          options.procedurePublicationNumber,
                  }),
            ...(options.isAboveEuropeanThreshold === undefined
                ? {}
                : {
                      isAboveEuropeanThreshold:
                          options.isAboveEuropeanThreshold,
                  }),
            ...(options.concessionSubjectType
                ? { concessionSubjectType: options.concessionSubjectType }
                : {}),
            ...(options.concessionaireName === undefined
                ? {}
                : { concessionaireName: options.concessionaireName }),
            // The register never reads the NUTS code, so the factory stamps one
            // to keep the rows shaped like the ones production writes.
            ...(options.placesOfPerformance === undefined
                ? {}
                : {
                      placesOfPerformance: options.placesOfPerformance.map(
                          (place) => ({
                              ...place,
                              nutsCode: nutsCodes.all[0].id,
                          }),
                      ),
                  }),
            ...(options.contractSignedOn === undefined
                ? {}
                : { contractSignedOn: options.contractSignedOn }),
            ...(options.contractStartsOn === undefined
                ? {}
                : { contractStartsOn: options.contractStartsOn }),
            terminatedOn,
        },
    });

    await publishAwardNoticeSet({
        concessionId,
        publishedAt: options.openedAt,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold ?? false,
        isAnnex4Exception: options.isAnnex4Exception ?? false,
    });

    const stored = await prisma.concession.findUniqueOrThrow({
        where: { id: concessionId },
        select: { publicationNumber: true },
    });
    if (!stored.publicationNumber) {
        throw new Error("Expected the opened concession to be numbered.");
    }

    return { concessionId, publicationNumber: stored.publicationNumber };
}

async function findProfileConcedentNames(
    organizationIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const concedents = await prisma.concedent.findMany({
        where: { organizationId: { in: [...organizationIds] } },
        select: { organizationId: true, concedentName: true },
    });

    return new Map(
        concedents.map(({ organizationId, concedentName }) => [
            organizationId,
            concedentName,
        ]),
    );
}

async function publishAwardNoticeSet(options: {
    readonly concessionId: string;
    readonly publishedAt: Date;
    readonly isAboveEuropeanThreshold: boolean;
    readonly isAnnex4Exception: boolean;
}): Promise<void> {
    if (!options.isAnnex4Exception) {
        await publishConcessionAwardNotice({
            concessionId: options.concessionId,
            publishedAt: options.publishedAt,
        });
        return;
    }

    const routingCase: ConcessionPublicationRoutingCase = {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Annex4Exception,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold,
        regimes: [ConcessionNoticeRegime.Standard],
    };
    const formKeys = ConcessionPublication.resolveConcessionPublicationFormKeys(
        { kind: ConcessionPublicationKind.AwardNotice, ...routingCase },
    );
    expectSuccessResult(formKeys);

    for (const formKey of formKeys.value) {
        await publishConcessionAwardNotice({
            concessionId: options.concessionId,
            publishedAt: options.publishedAt,
            formKey,
            routingCase,
        });
    }
}

/**
 * A concession the previous registry published only in TED, so the migration
 * loaded it open and numbered with no published award notice, awarded after a
 * procedure the previous registry does not hold. Only the migration writes
 * such a row, so its flags are stamped directly.
 */
export async function createMigratedConcessionWithoutNotice(options: {
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    readonly sequence: number;
}): Promise<{
    readonly concessionId: string;
    readonly publicationNumber: string;
}> {
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: options.concedentOrganizationId,
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: true,
    });

    await forceOpenConcession({ concessionId, sequence: options.sequence });

    const stored = await prisma.concession.update({
        where: { id: concessionId },
        data: {
            isMigrated: true,
            origin: ConcessionOrigin.LegacyProcedure,
            procedureId: null,
            procedurePublicationNumber: null,
        },
        select: { publicationNumber: true },
    });
    if (!stored.publicationNumber) {
        throw new Error("Expected the opened concession to be numbered.");
    }

    return { concessionId, publicationNumber: stored.publicationNumber };
}

/**
 * The basic data a special-law concession may still hold in the columns its law
 * hides (docs/adr/0037-special-law-concession-basic-data-reduction.md): written
 * before the law hid them, and never cleaned up.
 */
export type StaleSpecialLawBasicData = {
    readonly concessionaireName: string;
    readonly placesOfPerformance: readonly {
        readonly settlement: string;
        readonly municipality: string;
    }[];
    readonly contractSignedOn: Date;
    readonly contractStartsOn: Date;
    readonly contractValueEur: number;
    readonly contractDurationMonths: number;
    readonly subjectShortDescription: string;
    readonly objectShortDescription: string;
    readonly concessionTerritory: string;
};

/**
 * A published ЗУЧК concession whose hidden basic-data columns still hold
 * values. Nothing in production writes those columns any more, so they are
 * stamped directly.
 */
export async function createRegisteredSpecialLawConcessionWithStaleBasicData(options: {
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    readonly openedAt: Date;
    readonly sequence: number;
    readonly staleBasicData: StaleSpecialLawBasicData;
}): Promise<{
    readonly concessionId: string;
    readonly publicationNumber: string;
}> {
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: options.concedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: options.concessionName,
    });

    await forceOpenConcession({
        concessionId,
        sequence: options.sequence,
        publishedAt: options.openedAt,
    });

    const { placesOfPerformance, ...staleColumns } = options.staleBasicData;
    const stored = await prisma.concession.update({
        where: { id: concessionId },
        data: {
            ...staleColumns,
            placesOfPerformance: placesOfPerformance.map((place) => ({
                ...place,
                nutsCode: nutsCodes.all[0].id,
            })),
        },
        select: { publicationNumber: true },
    });
    if (!stored.publicationNumber) {
        throw new Error("Expected the opened concession to be numbered.");
    }

    await publishConcessionAwardNotice({
        concessionId,
        publishedAt: options.openedAt,
        formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
    });

    return { concessionId, publicationNumber: stored.publicationNumber };
}
