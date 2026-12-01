import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";

import { createConcessionaireSelectionDecisionAction } from "../../modules/procedures/features/concessionaire-selection-decision/application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../../modules/procedures/features/concessionaire-selection-decision/application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { signConcessionaireSelectionDecisionAction } from "../../modules/procedures/features/concessionaire-selection-decision/application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionKind } from "../../modules/procedures/features/concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import {
    reachReadyForDownload,
    reachSecondRankedReadyForDownload,
} from "../../modules/procedures/features/concessionaire-selection-decision/tests/integration/concessionaire-selection-decision-initial-data-factory";
import { completeProcedureAction } from "../../modules/procedures/features/procedure/application/complete-procedure/complete-procedure.action";
import { createProcedureAction } from "../../modules/procedures/features/procedure/application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../modules/procedures/features/procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../modules/procedures/features/procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../modules/procedures/features/procedure/domain/procedure-status";
import { ProcedureType } from "../../modules/procedures/features/procedure/domain/procedure-type";
import { ServicesSubType } from "../../modules/procedures/features/procedure/domain/services-sub-type";
import { procedureTestingRepository } from "../../modules/procedures/features/procedure/tests/integration/procedure-testing-repository";
import { closeBatchWithCompleteReport } from "../../modules/procedures/features/procedure-batch-closing-report/tests/integration/closing-report-initial-data-factory";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "./shared-initial-data-factory";
import { uniqueName } from "./unique-fixture-data";

// A procedure driven all the way to Completed through the real Server Actions,
// so specs on either side of the procedure/concession boundary can start from
// the state ProcedureCompletedEvent is published in. It lives outside
// `src/modules` because it spans both modules, which may not import each other.
//
// `namePrefix` is suffixed and used as an organization and concedent name, both
// capped at 50 characters, so keep it under 25.

const seededSettlement = settlements.all[0];
const concessionValueEur = 1_250_000.5;
const decisionNumber = "CSD-101/2026";
const decisionDate = new Date("2026-07-01T09:00:00.000Z");
// The second-place award states its own value, so it differs from the first
// decision's: a spec reading the seed can tell which decision it came from.
const secondRankConcessionValueEur = 980_000.75;
const secondRankDecisionNumber = "CSD-102/2026";
const secondRankDecisionDate = new Date("2026-07-15T09:00:00.000Z");

export type AwardedParticipantFixture = {
    readonly name: string;
    readonly registrationData: string;
    readonly nationality: string;
    readonly isGroup: boolean;
    readonly groupMembers: readonly {
        readonly name: string;
        readonly registrationData: string;
    }[];
    readonly groupRepresentative: string | null;
};

export type ProcedureBasicDataFixture = ReturnType<typeof buildBasicData>;

export type CompletedProcedureFixture = {
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly jointConcedentOrganizationIds: readonly string[];
    readonly procedureId: string;
    readonly concessionName: string;
    readonly procedurePublicationNumber: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly basicData: ProcedureBasicDataFixture;
    /** The participant the effective selection decision determined. */
    readonly awardedParticipant: AwardedParticipantFixture;
    /** The value stated by the effective selection decision. */
    readonly concessionValueEur: number;
    /** The number of the effective selection decision. */
    readonly awardDecisionNumber: string;
};

export type CreateCompletedProcedureOptions = {
    readonly namePrefix: string;
    readonly isAboveEuropeanThreshold?: boolean;
    readonly isJointProcedure?: boolean;
    readonly concessionaireIsGroup?: boolean;
    /**
     * Awards the second-ranked participant under чл. 121, ал. 2 ЗК after the
     * first award is signed, so the procedure completes on the second decision.
     */
    readonly awardsSecondRankedParticipant?: boolean;
    readonly servicesSubTypes?: readonly ServicesSubType[];
};

// Only the legacy data migration loads a BGN original, so a spec stamps it
// onto the completed procedure directly, together with the migrated flag the
// CHECK constraint requires.
export async function stampMigratedEstimatedValueBgn(
    procedureId: string,
    estimatedValueBgn: number,
): Promise<void> {
    await procedureTestingRepository.stampEstimatedValueBgn(procedureId, {
        isMigrated: true,
        status: ProcedureStatus.Completed,
        estimatedValueBgn,
    });
}

export async function createCompletedProcedure(
    options: CreateCompletedProcedureOptions,
): Promise<CompletedProcedureFixture> {
    const {
        namePrefix,
        isAboveEuropeanThreshold = false,
        isJointProcedure = false,
        concessionaireIsGroup = false,
        awardsSecondRankedParticipant = false,
        servicesSubTypes = [ServicesSubType.Business],
    } = options;

    const jointConcedent = isJointProcedure
        ? await createConcedent({
              organizationName: uniqueName(`${namePrefix} Joint Org`),
              concedentName: uniqueName(`${namePrefix} Joint Conc`),
          })
        : null;

    const concedent = await createConcedent({
        organizationName: uniqueName(`${namePrefix} Org`),
        concedentName: uniqueName(`${namePrefix} Conc`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName(`${namePrefix} Concession`);
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold,
        jointConcedentOrganizationIds: jointConcedent
            ? [jointConcedent.organizationId]
            : [],
    });
    expectSuccessResult(createResult);
    const { procedureId } = createResult.value;

    const basicData = buildBasicData(namePrefix, servicesSubTypes);
    const updateResult = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        ...basicData,
    });
    expectSuccessResult(updateResult);

    // The Lot ID is stamped by the full publication flow, which is not what
    // these specs cover, so the procedure is opened directly.
    const procedurePublicationNumber = uniqueName("1127").replace(" ", "-");
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        procedurePublicationNumber,
    );

    const firstRankedParticipant = buildAwardedParticipant(
        namePrefix,
        concessionaireIsGroup,
    );
    await signConcessionaireSelectionDecision(
        procedureId,
        firstRankedParticipant,
    );

    const secondRankedParticipant = awardsSecondRankedParticipant
        ? buildAwardedParticipant(`${namePrefix} Второ`, concessionaireIsGroup)
        : null;
    if (secondRankedParticipant) {
        await signSecondRankedConcessionaireSelectionDecision(
            procedureId,
            secondRankedParticipant,
        );
    }

    const completeResult = await completeProcedureAction({ procedureId });
    expectSuccessResult(completeResult);

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
        jointConcedentOrganizationIds: jointConcedent
            ? [jointConcedent.organizationId]
            : [],
        procedureId,
        concessionName,
        procedurePublicationNumber,
        isAboveEuropeanThreshold,
        basicData,
        awardedParticipant: secondRankedParticipant ?? firstRankedParticipant,
        concessionValueEur: secondRankedParticipant
            ? secondRankConcessionValueEur
            : concessionValueEur,
        awardDecisionNumber: secondRankedParticipant
            ? secondRankDecisionNumber
            : decisionNumber,
    };
}

// Closes the registry file the completed procedure is entered in, filling its
// closing report and closing it through the real Server Actions, as the
// concedent officer signed in by createCompletedProcedure.
export async function closeCompletedProcedureBatch(
    procedureId: string,
): Promise<void> {
    await closeBatchWithCompleteReport(procedureId);
}

// Only the fields a concession copies from its procedure, so a spec asserting
// the copy has one place to read the expected values from.
function buildBasicData(
    namePrefix: string,
    servicesSubTypes: readonly ServicesSubType[],
) {
    return {
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [...servicesSubTypes],
        // The concession award notice binds these read-only from the procedure
        // that produced it, so a procedure without them yields a notice that can
        // never pass its own required checks.
        cpvMain: cpvCodes.all[0].id,
        procedureType: ProcedureType.Open,
        estimatedValueEur: 1_500_000,
        awardCriteria: [
            {
                criterionName: `${namePrefix} — икономически показател`,
                relativeWeight: 60,
            },
            {
                criterionName: `${namePrefix} — технически показател`,
                relativeWeight: 40,
            },
        ],
        subjectShortDescription: `${namePrefix} — предметът на концесията, описан достатъчно подробно за проверката.`,
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: nutsCodes.all[0].id,
        objectShortDescription: `${namePrefix} — обектът на концесията, описан подробно.`,
        concessionTerritory: `${namePrefix} — територия на концесията по кадастрални граници.`,
        businessActivities: [
            {
                key: createUuid(),
                description: `${namePrefix} — стопански дейности с обекта на концесията.`,
            },
        ],
        geoLat: 42.5,
        geoLng: 23.25,
        maxDurationMonths: 120,
        euFunded: false,
        euProjectInfo: null,
    };
}

function buildAwardedParticipant(
    namePrefix: string,
    isGroup: boolean,
): AwardedParticipantFixture {
    const groupMembers = isGroup
        ? [
              {
                  name: uniqueName(`${namePrefix} Обединение Член 1`),
                  registrationData: "203456789",
              },
              {
                  name: uniqueName(`${namePrefix} Обединение Член 2`),
                  registrationData: "203456790",
              },
          ]
        : [];

    return {
        name: uniqueName(`${namePrefix} Концесионер`),
        registrationData: "203456788",
        nationality: "BGR",
        isGroup,
        groupMembers,
        groupRepresentative: isGroup ? groupMembers[0].name : null,
    };
}

async function signConcessionaireSelectionDecision(
    procedureId: string,
    awardedParticipant: AwardedParticipantFixture,
): Promise<void> {
    const decisionResult = await createConcessionaireSelectionDecisionAction({
        procedureId,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
    });
    expectSuccessResult(decisionResult);
    const { concessionaireSelectionDecisionId } = decisionResult.value;

    await reachReadyForDownload(concessionaireSelectionDecisionId, {
        awardedParticipant: {
            ...awardedParticipant,
            groupMembers: [...awardedParticipant.groupMembers],
        },
        concessionValue: concessionValueEur,
    });

    const generateResult =
        await generateConcessionaireSelectionDecisionDocumentAction({
            concessionaireSelectionDecisionId,
        });
    expectSuccessResult(generateResult);

    const documentResult = await documentService.createGeneratedDocument({
        body: Buffer.from("signed concessionaire selection decision"),
        name: "signed-concessionaire-selection-decision.pdf",
        contentType: "application/pdf",
        scopeId: concessionaireSelectionDecisionId,
    });
    expectSuccessResult(documentResult);

    const signResult = await signConcessionaireSelectionDecisionAction({
        concessionaireSelectionDecisionId,
        signedDocumentId: documentResult.value.documentId,
        decisionNumber,
        decisionDate,
    });
    expectSuccessResult(signResult);
}

async function signSecondRankedConcessionaireSelectionDecision(
    procedureId: string,
    awardedParticipant: AwardedParticipantFixture,
): Promise<void> {
    const decisionResult = await createConcessionaireSelectionDecisionAction({
        procedureId,
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
    });
    expectSuccessResult(decisionResult);
    const { concessionaireSelectionDecisionId } = decisionResult.value;

    await reachSecondRankedReadyForDownload(concessionaireSelectionDecisionId, {
        awardedParticipant: {
            ...awardedParticipant,
            groupMembers: [...awardedParticipant.groupMembers],
        },
        concessionValue: secondRankConcessionValueEur,
    });

    const generateResult =
        await generateConcessionaireSelectionDecisionDocumentAction({
            concessionaireSelectionDecisionId,
        });
    expectSuccessResult(generateResult);

    const documentResult = await documentService.createGeneratedDocument({
        body: Buffer.from("signed second rank selection decision"),
        name: "signed-second-rank-selection-decision.pdf",
        contentType: "application/pdf",
        scopeId: concessionaireSelectionDecisionId,
    });
    expectSuccessResult(documentResult);

    const signResult = await signConcessionaireSelectionDecisionAction({
        concessionaireSelectionDecisionId,
        signedDocumentId: documentResult.value.documentId,
        decisionNumber: secondRankDecisionNumber,
        decisionDate: secondRankDecisionDate,
    });
    expectSuccessResult(signResult);
}
