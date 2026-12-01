import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";
import {
    BgPublicationFormKey,
    type PublicationFormAnswerValue,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createOriginProcedure } from "@/tests/integration/origin-procedure-initial-data-factory";
import {
    createConcedent,
    createPublicImageDocument,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createConcessionAmendmentUseCase } from "../../features/concession/application/create-concession-amendment/create-concession-amendment";
import type { UpdateConcessionBasicDataFormInput } from "../../features/concession/application/update-concession-basic-data/update-concession-basic-data.validation";
import { AwardedParticipantRank } from "../../features/concession/domain/awarded-participant-rank";
import {
    Concession,
    type ConcessionPlaceOfPerformance,
} from "../../features/concession/domain/concession";
import { ConcessionStatus } from "../../features/concession/domain/concession-status";
import { ConcessionSubjectType } from "../../features/concession/domain/concession-subject-type";
import { concessionRepository } from "../../features/concession/infrastructure/concession-repository";
import { ConcessionDocument } from "../../features/concession-documents/domain/concession-document";
import {
    ConcessionDocumentType,
    getRequiredConcessionDocumentTypes,
} from "../../features/concession-documents/domain/concession-document-type";
import { concessionDocumentRepository } from "../../features/concession-documents/infrastructure/concession-document-repository";
import { ConcessionExecutionInfo } from "../../features/concession-execution-info/domain/concession-execution-info";
import type { ConcessionExecutionInfoStatus } from "../../features/concession-execution-info/domain/concession-execution-info-status";
import { concessionExecutionInfoRepository } from "../../features/concession-execution-info/infrastructure/concession-execution-info-repository";
import { ConcessionPublication } from "../../features/concession-publication/domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../features/concession-publication/domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../features/concession-publication/domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../features/concession-publication/domain/concession-publication-status";
import { concessionPublicationRepository } from "../../features/concession-publication/infrastructure/concession-publication-repository";
import { createConcessionSubcontractingContractAction } from "../../features/concession-subcontractors/application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import type { CreateConcessionSubcontractingContractFormInput } from "../../features/concession-subcontractors/application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.validation";
import { updateConcessionSubcontractingInfoAction } from "../../features/concession-subcontractors/application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";

export async function createConcessionOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
}): Promise<{
    readonly organizationId: string;
    readonly employeeUserId: string;
}> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        // Administrator as well as officer, and contact details filled: a
        // procedure-born concession needs a real procedure to point at since
        // `procedureId` became a foreign key, and opening one requires both.
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
    };
}

// Seeds the concession's concedent name from the profile, as the create use
// cases do; an organization with no profile gets a fixed name.
async function findProfileConcedentName(
    organizationId: string,
): Promise<string> {
    const concedent = await prisma.concedent.findUnique({
        where: { organizationId },
        select: { concedentName: true },
    });

    return concedent?.concedentName ?? "Кмет на община Тестово";
}

export async function createSpecialLawConcession(options: {
    readonly concedentOrganizationId: string;
    readonly law?: SpecialConcessionLaw;
    readonly concessionName?: string;
    readonly concedentName?: string;
}): Promise<{ readonly concessionId: string }> {
    const createResult = Concession.create({
        concedentOrganizationId: options.concedentOrganizationId,
        law: options.law ?? ConcessionLaw.Zuchk,
        concessionName: options.concessionName ?? "Концесия за морски плаж",
        concedentName:
            options.concedentName ??
            (await findProfileConcedentName(options.concedentOrganizationId)),
        concedentType: ConcedentType.State,
    });
    expectSuccessResult(createResult);

    const { concession } = createResult.value;
    await executeInTransaction(() => concessionRepository.create(concession));

    return { concessionId: concession.id };
}

export async function createOfficerWithSpecialLawConcession(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
    readonly employeeUserId: string;
}> {
    const { organizationId, employeeUserId } = await createConcessionOfficer({
        organizationName: uniqueName("Seaside Municipality"),
        concedentName: uniqueName("Seaside Beaches Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Концесия за морски плаж"),
    });

    return { organizationId, concessionId, employeeUserId };
}

export async function createProcedureBornConcession(options: {
    readonly concedentOrganizationId: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly concessionName?: string;
    readonly procedureId?: string;
    readonly placesOfPerformance?: ConcessionPlaceOfPerformance[];
    readonly concedentName?: string;
    readonly jointConcedents?: readonly JointConcedent[];
}): Promise<{ readonly concessionId: string }> {
    const procedureId = options.procedureId ?? (await createOriginProcedure());

    const createResult = Concession.createFromProcedure({
        concedentOrganizationId: options.concedentOrganizationId,
        procedureId,
        procedurePublicationNumber: null,
        concessionName: options.concessionName ?? "Концесия от процедура",
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        placesOfPerformance: options.placesOfPerformance ?? [],
        businessActivities: [],
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        services: [],
        euFundedProject: null,
        euProjectInformation: null,
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: "Концесионер ЕООД",
        concessionaireRegistrationData: "ЕИК 205123456",
        concessionaireNationality: "BGR",
        concessionaireIsGroup: false,
        concessionaireGroupMembers: [],
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractDurationMonths: null,
        concedentName:
            options.concedentName ??
            (await findProfileConcedentName(options.concedentOrganizationId)),
        jointConcedents: options.jointConcedents ?? [],
    });
    expectSuccessResult(createResult);

    const { concession } = createResult.value;
    await executeInTransaction(() => concessionRepository.create(concession));

    return { concessionId: concession.id };
}

// One whole autosave request, as the basic-data form sends it: every field the
// author owns, read off the concession, with the change under test applied on
// top. There is no partial request — one flat schema serves every law — so a test
// that edits one field states the rest by reading them back.
export function buildConcessionBasicDataInput(
    concession: Concession,
    overrides: Partial<UpdateConcessionBasicDataFormInput> = {},
): UpdateConcessionBasicDataFormInput {
    return {
        concessionId: concession.id,
        contractValueEur: concession.contractValueEur,
        contractSignedOn: concession.contractSignedOn,
        contractStartsOn: concession.contractStartsOn,
        contractDurationMonths: concession.contractDurationMonths,
        concessionName: concession.concessionName,
        concedentName: concession.concedentName,
        jointConcedentNames: concession.jointConcedents.map((row) => ({
            ...row,
        })),
        subjectShortDescription: concession.subjectShortDescription,
        objectShortDescription: concession.objectShortDescription,
        concessionTerritory: concession.concessionTerritory,
        placesOfPerformance: concession.placesOfPerformance.map((place) => ({
            ...place,
        })),
        geoLat: concession.geoLat,
        geoLng: concession.geoLng,
        awardDecisionNumber: concession.awardDecisionNumber,
        awardDecisionDate: concession.awardDecisionDate,
        awardedParticipantRank: concession.awardedParticipantRank,
        awardedParticipantRankOtherExplanation:
            concession.awardedParticipantRankOtherExplanation,
        mainCpvCode: concession.mainCpvCode,
        additionalCpvCodes: [...concession.additionalCpvCodes],
        estimatedValueEur: concession.estimatedValueEur,
        worksVolume: concession.worksVolume,
        services: concession.services.map((service) => ({ ...service })),
        economicActivities: concession.economicActivities.map((activity) => ({
            ...activity,
        })),
        investmentProgramAmountEur: concession.investmentProgramAmountEur,
        minimumConcessionRemunerationEur:
            concession.minimumConcessionRemunerationEur,
        concessionPaymentsEur: concession.concessionPaymentsEur,
        euFundedProject: concession.euFundedProject,
        euProjectInformation: concession.euProjectInformation,
        concessionaireName: concession.concessionaireName,
        concessionaireRegistrationData:
            concession.concessionaireRegistrationData,
        concessionaireNationality: concession.concessionaireNationality,
        concessionaireIsGroup: concession.concessionaireIsGroup,
        concessionaireGroupMembers:
            concession.concessionaireGroupMembers?.map((member) => ({
                ...member,
            })) ?? null,
        concessionaireGroupRepresentative:
            concession.concessionaireGroupRepresentative,
        ...overrides,
    };
}

// The facts the publish gate requires under every law that a fixture has to
// state itself: no procedure seeds what the concessionaire may do with the
// object of the concession, and only a ЗК concession inherits its procedure's
// EU-funding answer, so a special-law concession has to be told both.
export function buildAuthorEnteredPublishRequirements(): Pick<
    UpdateConcessionBasicDataFormInput,
    "economicActivities" | "euFundedProject"
> {
    return {
        economicActivities: [
            {
                key: createUuid(),
                description:
                    "Извършване на търговска дейност с обекта на концесията",
            },
        ],
        euFundedProject: false,
    };
}

// Loads a concession so a test can read the fields it is about to send back.
export async function readConcession(
    concessionId: string,
): Promise<Concession> {
    return loadConcession(concessionId);
}

// The point on the map `completeSpecialLawConcessionData` stamps.
export const specialLawConcessionCoordinates = {
    geoLat: 42.5,
    geoLng: 27.47,
} as const;

// Fills every field the publish gate requires, so a special-law draft can reach
// PendingPublication. Callers that only need the concession out of Draft use
// this instead of restating the mandatory set. A special-law register holds
// only the name and the point on the map; the rest of the concession is stated
// in its publication form.
export async function completeSpecialLawConcessionData(options: {
    readonly concessionId: string;
}): Promise<void> {
    const concession = await loadConcession(options.concessionId);

    expectSuccessResult(
        concession.updateSpecialLawBasicData({
            concessionName: concession.concessionName,
            concedentName: concession.concedentName,
            ...specialLawConcessionCoordinates,
        }),
    );

    await executeInTransaction(() => concessionRepository.update(concession));
}

// Fills every field the publish gate requires of a ЗК concession that was not
// born of a procedure — an Приложение № 4 exception concession — so its draft
// can reach PendingPublication once its subject is chosen.
export async function completeZkConcessionData(options: {
    readonly concessionId: string;
}): Promise<void> {
    const concession = await loadConcession(options.concessionId);
    const settlement = settlements.all[0];

    expectSuccessResult(
        concession.updateConcessionBasicData({
            contractValueEur: 1_250_000.5,
            contractSignedOn: new Date("2026-03-10T00:00:00.000Z"),
            contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
            contractDurationMonths: 120,
            concessionName: concession.concessionName,
            concedentName: concession.concedentName,
            jointConcedentNames: [],
            subjectShortDescription:
                "Предоставяне на концесия за услуга, включително поддържане и охрана на обекта.",
            placesOfPerformance: [
                {
                    settlement: settlement.id,
                    municipality: settlement.municipalityId,
                    nutsCode: nutsCodes.all[0].id,
                },
            ],
            awardDecisionNumber: "РД-02-14-1120",
            awardDecisionDate: new Date("2026-02-20T00:00:00.000Z"),
            awardedParticipantRank: AwardedParticipantRank.FirstRanked,
            awardedParticipantRankOtherExplanation: null,
            mainCpvCode: cpvCodes.all[0].id,
            additionalCpvCodes: [],
            estimatedValueEur: 1_400_000,
            worksVolume: null,
            services: [
                {
                    key: createUuid(),
                    name: "Поддържане на съоръженията на обекта",
                    cpvCode: cpvCodes.all[0].id,
                    priceEur: 12.5,
                },
            ],
            economicActivities: [
                {
                    key: createUuid(),
                    description:
                        "Извършване на търговска дейност с обекта на концесията",
                },
            ],
            investmentProgramAmountEur: null,
            minimumConcessionRemunerationEur: 48_000,
            concessionPaymentsEur: null,
            euFundedProject: false,
            euProjectInformation: null,
            objectShortDescription:
                "Обект на концесията с прилежащата му територия.",
            concessionTerritory: "Поземлен имот с площ 12 500 кв. м",
            geoLat: specialLawConcessionCoordinates.geoLat,
            geoLng: specialLawConcessionCoordinates.geoLng,
            concessionaireName: "Концесионер ЕООД",
            concessionaireRegistrationData: "ЕИК 205123456",
            concessionaireNationality: "BGR",
            concessionaireIsGroup: false,
            concessionaireGroupMembers: null,
            concessionaireGroupRepresentative: null,
        }),
    );

    await executeInTransaction(() => concessionRepository.update(concession));
}

export async function beginConcessionPublication(options: {
    readonly concessionId: string;
}): Promise<void> {
    const concession = await loadConcession(options.concessionId);

    expectSuccessResult(concession.beginPublication());
    await executeInTransaction(() => concessionRepository.update(concession));
}

// Drives a concession to Open, where it first receives a publication number
// and becomes citable outside the workspace. The move out of Draft is stamped
// directly rather than run through `beginPublication`, whose completeness gate
// needs the whole contract filled in — that gate has its own specs, and a
// caller that only needs an opened concession to read back should not have to
// satisfy it.
//
// Deliberately not named openConcession: that is the production use case the
// publication handler calls, which enforces the gate this one skips.
export async function forceOpenConcession(options: {
    readonly concessionId: string;
    readonly concedentType?: ConcedentType;
    readonly sequence?: number;
    readonly publishedAt?: Date;
}): Promise<void> {
    await prisma.concession.update({
        where: { id: options.concessionId },
        data: { status: ConcessionStatus.PendingPublication },
    });

    const concession = await loadConcession(options.concessionId);

    expectSuccessResult(
        concession.open({
            concedentType: options.concedentType ?? ConcedentType.Municipal,
            sequence: options.sequence ?? 1,
            publishedAt: options.publishedAt ?? new Date(),
        }),
    );
    await executeInTransaction(() => concessionRepository.update(concession));
}

// An open concession the legacy data migration loaded and the concedent has not
// enriched yet. Only the migration writes such a row, so the migrated flag is
// stamped directly.
export async function createOfficerWithMigratedOpenConcession(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
    readonly employeeUserId: string;
}> {
    const created = await createOfficerWithSpecialLawConcession();
    await completeSpecialLawConcessionData({
        concessionId: created.concessionId,
    });
    await forceOpenConcession({ concessionId: created.concessionId });
    await prisma.concession.update({
        where: { id: created.concessionId },
        data: { isMigrated: true },
    });

    return created;
}

export async function createOfficerWithMigratedOpenZkConcession(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
    readonly employeeUserId: string;
}> {
    const { organizationId, employeeUserId } = await createConcessionOfficer({
        organizationName: uniqueName("Migrated Procedure Municipality"),
        concedentName: uniqueName("Migrated Procedure Concedent"),
    });
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: organizationId,
        isAboveEuropeanThreshold: false,
        concessionName: uniqueName("Мигрирана концесия от процедура"),
    });
    await completeZkConcessionData({ concessionId });
    await forceOpenConcession({ concessionId });
    await prisma.concession.update({
        where: { id: concessionId },
        data: { isMigrated: true, servicesSubTypes: ["business"] },
    });

    return { organizationId, concessionId, employeeUserId };
}

// The isolated, editable copy an in-force concession is amended through.
// Requires the concession to already be Open (see forceOpenConcession).
export async function createConcessionAmendment(options: {
    readonly concessionId: string;
}): Promise<{ readonly amendmentId: string }> {
    const original = await loadConcession(options.concessionId);

    const result = await createConcessionAmendmentUseCase(original);
    expectSuccessResult(result);

    return { amendmentId: result.value.amendmentId };
}

// Saves Section 1 with only the given activity values, replacing any entries
// saved before, and returns the new entries' ids in input order.
export async function saveConcessionSubcontractingLists(options: {
    readonly concessionId: string;
    readonly activities?: readonly string[];
}): Promise<{
    readonly activityIds: readonly string[];
}> {
    const result = await updateConcessionSubcontractingInfoAction({
        concessionId: options.concessionId,
        conditionsOnSubcontracting: null,
        participantDeclaredSubcontractorsInApplication: null,
        applicationSpecifiesNamedSubcontractors: null,
        subcontractedSharePercentage: null,
        activities: (options.activities ?? []).map((value) => ({
            id: null,
            value,
        })),
    });
    expectSuccessResult(result);

    return {
        activityIds: result.value.activities.map((activity) => activity.id),
    };
}

export async function attachConcessionSubcontractingContract(
    input: CreateConcessionSubcontractingContractFormInput,
): Promise<{ readonly contractId: string }> {
    const result = await createConcessionSubcontractingContractAction(input);
    expectSuccessResult(result);

    return { contractId: result.value.contractId };
}

async function loadConcession(concessionId: string): Promise<Concession> {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

export async function attachConcessionDocument(options: {
    readonly concessionId: string;
    readonly law?: ConcessionLaw;
    readonly type?: ConcessionDocumentType;
}): Promise<{ readonly concessionDocumentId: string }> {
    const { documentId } = await createPublicImageDocument({
        scopeId: options.concessionId,
    });

    const createResult = ConcessionDocument.create({
        concessionId: options.concessionId,
        law: options.law ?? ConcessionLaw.Zuchk,
        type: options.type ?? ConcessionDocumentType.ContractOriginal,
        description: "Концесионен договор",
        documentId,
    });
    expectSuccessResult(createResult);

    const concessionDocument = createResult.value;
    await executeInTransaction(() =>
        concessionDocumentRepository.save(concessionDocument),
    );

    return { concessionDocumentId: concessionDocument.id };
}

// Attaches one document of every type the law requires, so the publish gate's
// document check passes. Callers that need the gate to fail attach a subset, or
// nothing at all.
export async function attachRequiredConcessionDocuments(options: {
    readonly concessionId: string;
    readonly law: ConcessionLaw;
}): Promise<void> {
    for (const type of getRequiredConcessionDocumentTypes(options.law)) {
        await attachConcessionDocument({
            concessionId: options.concessionId,
            law: options.law,
            type,
        });
    }
}

export async function attachConcessionPublication(options: {
    readonly concessionId: string;
}): Promise<{ readonly concessionPublicationId: string }> {
    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId: createUuid(),
        formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
        law: ConcessionLaw.Zuchk,
    });
    expectSuccessResult(createResult);

    const concessionPublication = createResult.value;
    await executeInTransaction(() =>
        concessionPublicationRepository.create(concessionPublication),
    );

    return { concessionPublicationId: concessionPublication.id };
}

// A publication of the concession that is already published, with a real form
// behind it holding the given answers: what a reader of the concession's
// published record — the «било» side of a ЗУЧК amendment notice, the
// termination information — consults. Attached directly rather than driven
// through the publish flow, so a test states exactly what each notice said.
export async function attachPublishedConcessionPublication(options: {
    readonly concessionId: string;
    readonly formKey: ConcessionPublicationFormKey;
    readonly law: SpecialConcessionLaw;
    readonly kind?: ConcessionPublicationKind;
    readonly correctsPublicationId?: string | null;
    readonly values: Readonly<Record<string, PublicationFormAnswerValue>>;
    readonly repeatableInstances?: Readonly<Record<string, number>>;
    readonly publishedAt?: Date;
}): Promise<{
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}> {
    const formResult = await publicationFormService.createForm({
        formKey: options.formKey,
        seed: {},
    });
    expectSuccessResult(formResult);
    const publicationFormId = formResult.value.formId;

    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { answers: true },
    });
    const answers = form.answers as {
        readonly values: Record<string, PublicationFormAnswerValue>;
        readonly repeatableInstances: Record<string, number>;
    };
    await prisma.publicationForm.update({
        where: { id: publicationFormId },
        data: {
            answers: {
                ...answers,
                values: { ...answers.values, ...options.values },
                repeatableInstances: {
                    ...answers.repeatableInstances,
                    ...options.repeatableInstances,
                },
            },
        },
    });

    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId,
        formKey: options.formKey,
        law: options.law,
        kind: options.kind,
        correctsPublicationId: options.correctsPublicationId ?? null,
    });
    expectSuccessResult(createResult);
    const publication = createResult.value;
    await executeInTransaction(() =>
        concessionPublicationRepository.create(publication),
    );

    publication.syncStatus(
        ConcessionPublicationStatus.Published,
        options.publishedAt ?? new Date(),
    );
    await executeInTransaction(() =>
        concessionPublicationRepository.update(publication),
    );

    return { concessionPublicationId: publication.id, publicationFormId };
}

// The amendment notice an amendment owns while it is authored. Attached directly
// rather than through createConcessionAmendmentNotice, so a test of the lifecycle
// around the notice does not have to satisfy the routing that picks its form —
// which under ЗК above the European threshold asks for the amendment's legal
// ground first. The link therefore carries a real form at the national amendment
// key under the ЗУЧК routing case, which asks for no ground, with the
// amendment-notice kind that actually drives the behaviour under test.
export async function attachConcessionAmendmentNotice(options: {
    readonly concessionId: string;
    readonly correctsPublicationId?: string | null;
    readonly status?: ConcessionPublicationStatus;
    readonly publishedAt?: Date;
}): Promise<{
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}> {
    const formResult = await publicationFormService.createForm({
        formKey: ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        seed: {},
    });
    expectSuccessResult(formResult);
    const publicationFormId = formResult.value.formId;

    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId,
        formKey: ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        kind: ConcessionPublicationKind.AmendmentNotice,
        correctsPublicationId: options.correctsPublicationId ?? null,
        law: ConcessionLaw.Zuchk,
    });
    expectSuccessResult(createResult);

    const concessionPublication = createResult.value;
    if (options.status) {
        concessionPublication.syncStatus(options.status, options.publishedAt);
    }

    await executeInTransaction(async () => {
        await concessionPublicationRepository.create(concessionPublication);
        await concessionPublicationRepository.update(concessionPublication);
    });

    return {
        concessionPublicationId: concessionPublication.id,
        publicationFormId,
    };
}

// A yearly execution information report with a real form behind it, attached
// directly rather than through the create action so a test of the lifecycle
// around the report — the sweep, the public page, the digest — does not have to
// satisfy the year rule or the concession's status. A status moves both the
// mirror and the form itself, which is what the readers actually consult.
export async function attachConcessionExecutionInfo(options: {
    readonly concessionId: string;
    readonly reportingYear?: number;
    readonly status?: ConcessionExecutionInfoStatus;
    readonly publishedAt?: Date;
}): Promise<{
    readonly executionInfoId: string;
    readonly publicationFormId: string;
}> {
    const formResult = await publicationFormService.createForm({
        formKey: BgPublicationFormKey.ConcessionExecutionInfo,
        seed: {},
    });
    expectSuccessResult(formResult);
    const publicationFormId = formResult.value.formId;

    const createResult = ConcessionExecutionInfo.create({
        concessionId: options.concessionId,
        publicationFormId,
        formKey: BgPublicationFormKey.ConcessionExecutionInfo,
        reportingYear: options.reportingYear ?? 2025,
    });
    expectSuccessResult(createResult);

    const executionInfo = createResult.value;
    if (options.status) {
        executionInfo.syncStatus(options.status, options.publishedAt);
    }

    await executeInTransaction(async () => {
        await concessionExecutionInfoRepository.create(executionInfo);
    });

    if (options.status) {
        await prisma.publicationForm.update({
            where: { id: publicationFormId },
            data: { status: options.status },
        });
    }

    return { executionInfoId: executionInfo.id, publicationFormId };
}

// Fills the concession facts the execution-info seed reads — what the contract
// assigns for 3.3–3.5 and the programme total — on a concession still in Draft:
// the basic-data update is a draft-only transition, so this runs before the
// concession is opened. Row keys are minted here, as the basic-data form would.
export async function updateConcessionExecutionSources(options: {
    readonly concessionId: string;
    readonly worksVolume?: string | null;
    readonly services?: readonly {
        readonly name: string;
        readonly cpvCode: string;
        readonly priceEur: number;
    }[];
    readonly economicActivities?: readonly { readonly description: string }[];
    readonly investmentProgramAmountEur?: number | null;
}): Promise<void> {
    const concession = await loadConcession(options.concessionId);

    expectSuccessResult(
        concession.updateConcessionBasicData(
            buildConcessionBasicDataInput(concession, {
                ...(options.worksVolume !== undefined
                    ? { worksVolume: options.worksVolume }
                    : {}),
                ...(options.services
                    ? {
                          services: options.services.map((service) => ({
                              key: createUuid(),
                              ...service,
                          })),
                      }
                    : {}),
                ...(options.economicActivities
                    ? {
                          economicActivities: options.economicActivities.map(
                              (activity) => ({
                                  key: createUuid(),
                                  ...activity,
                              }),
                          ),
                      }
                    : {}),
                ...(options.investmentProgramAmountEur !== undefined
                    ? {
                          investmentProgramAmountEur:
                              options.investmentProgramAmountEur,
                      }
                    : {}),
            }),
        ),
    );

    await executeInTransaction(() => concessionRepository.update(concession));
}

// Marks an award notice published, which is what a later amendment notice chains
// off through correctsPublicationId.
export async function markConcessionPublicationPublished(options: {
    readonly concessionPublicationId: string;
    readonly publishedAt?: Date;
}): Promise<void> {
    const link = await concessionPublicationRepository.findById(
        options.concessionPublicationId,
    );
    if (!link) {
        throw new Error(
            `Expected concession publication ${options.concessionPublicationId} to exist.`,
        );
    }

    link.syncStatus(
        ConcessionPublicationStatus.Published,
        options.publishedAt ?? new Date(),
    );
    await executeInTransaction(() =>
        concessionPublicationRepository.update(link),
    );
}
