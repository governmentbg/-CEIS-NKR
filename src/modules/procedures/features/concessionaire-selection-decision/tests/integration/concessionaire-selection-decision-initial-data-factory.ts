import { documentService } from "@/building-blocks/document";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createConcessionaireSelectionDecisionAction } from "../../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { signConcessionaireSelectionDecisionAction } from "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";
import { updateConcessionaireSelectionDecisionDataAction } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";
import type {
    UpdateFirstRankedSelectionDecisionDataFormInput,
    UpdateSecondRankedSelectionDecisionDataFormInput,
} from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.validation";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ContractSigningSubject } from "../../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";

// Builds a concessionaire-selection decision the way production does: a
// concedent officer creates a procedure, the procedure reaches OPEN (set
// directly — the real path is the full publication flow), and the decision is
// created through the real Server Action.

export type ConcessionaireSelectionDecisionFixture = {
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly procedureId: string;
    readonly concessionaireSelectionDecisionId: string;
    readonly concessionName: string;
};

export async function createOpenProcedure(options: {
    readonly namePrefix: string;
    readonly concedentType?: ConcedentType;
}): Promise<{
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly procedureId: string;
    readonly concessionName: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`${options.namePrefix} Organization`),
        concedentName: uniqueName(`${options.namePrefix} Concedent`),
        concedentType: options.concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName(`${options.namePrefix} Concession`);
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const procedureId = createResult.value.procedureId;

    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        uniqueName("PROC").replace(" ", "-"),
    );

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
        procedureId,
        concessionName,
    };
}

export async function createDraftConcessionaireSelectionDecision(options: {
    readonly namePrefix: string;
    readonly concedentType?: ConcedentType;
}): Promise<ConcessionaireSelectionDecisionFixture> {
    const procedure = await createOpenProcedure(options);

    const decisionResult = await createConcessionaireSelectionDecisionAction({
        procedureId: procedure.procedureId,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
    });
    expectSuccessResult(decisionResult);

    return {
        ...procedure,
        concessionaireSelectionDecisionId:
            decisionResult.value.concessionaireSelectionDecisionId,
    };
}

export type SecondRankedSelectionDecisionFixture =
    ConcessionaireSelectionDecisionFixture & {
        readonly firstRankedDecisionId: string;
    };

// A second-place decision can only exist behind a signed first-ranked one, so
// the fixture drives the first decision all the way through signing first.
export async function createDraftSecondRankedSelectionDecision(options: {
    readonly namePrefix: string;
    readonly concedentType?: ConcedentType;
}): Promise<SecondRankedSelectionDecisionFixture> {
    const firstRanked =
        await createDraftConcessionaireSelectionDecision(options);
    await reachSigned(firstRanked.concessionaireSelectionDecisionId);

    const decisionResult = await createConcessionaireSelectionDecisionAction({
        procedureId: firstRanked.procedureId,
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
    });
    expectSuccessResult(decisionResult);

    return {
        ...firstRanked,
        firstRankedDecisionId: firstRanked.concessionaireSelectionDecisionId,
        concessionaireSelectionDecisionId:
            decisionResult.value.concessionaireSelectionDecisionId,
    };
}

export const validMotives =
    "Участникът е класиран на първо място съгласно протокола на комисията.";
export const validSignatoryName = "Иван Петров";

export function buildUpdateConcessionaireSelectionDecisionDataInput(
    concessionaireSelectionDecisionId: string,
    overrides: Partial<UpdateFirstRankedSelectionDecisionDataFormInput> = {},
): UpdateFirstRankedSelectionDecisionDataFormInput {
    return {
        concessionaireSelectionDecisionId,
        additionalLegalBasis: null,
        commissionProtocolNumber: "12",
        commissionProtocolDate: new Date("2026-06-20T09:00:00.000Z"),
        commissionAppointmentAct: "Заповед № 5 от 01.06.2026 г.",
        otherFactualCircumstances: null,
        awardedParticipant: {
            name: "Концесия Груп ЕООД",
            registrationData: "203456789",
            nationality: "BGR",
            isGroup: false,
            groupMembers: [],
            groupRepresentative: null,
        },
        technicalFunctionalRequirements: [
            "Поддържане на плажната ивица целогодишно.",
        ],
        concessionValue: 1_250_000.5,
        otherFinancialEconomicRequirements: [],
        legalRequirements: ["Сключване на застраховка за срока на концесията."],
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        contractSigningTermDays: 30,
        additionalDispositiveItems: [],
        motives: validMotives,
        signatoryName: validSignatoryName,
        ...overrides,
    };
}

export const validSecondRankMotives =
    "Класираният на първо място участник отказа да сключи концесионен договор.";

// Deliberately different from the first decision's, so a spec reading the
// effective decision proves which of the two it took the value from.
export const secondRankConcessionValue = 980_000.75;

export function buildUpdateSecondRankedSelectionDecisionDataInput(
    concessionaireSelectionDecisionId: string,
    overrides: Partial<UpdateSecondRankedSelectionDecisionDataFormInput> = {},
): UpdateSecondRankedSelectionDecisionDataFormInput {
    return {
        concessionaireSelectionDecisionId,
        additionalLegalBasis: null,
        otherFactualCircumstances: null,
        awardedParticipant: {
            name: "Второ Класиран ЕООД",
            registrationData: "204567890",
            nationality: "BGR",
            isGroup: false,
            groupMembers: [],
            groupRepresentative: null,
        },
        technicalFunctionalRequirements: [
            "Поддържане на плажната ивица целогодишно.",
        ],
        concessionValue: secondRankConcessionValue,
        otherFinancialEconomicRequirements: [],
        legalRequirements: ["Сключване на застраховка за срока на концесията."],
        secondRankAwardReason: SecondRankAwardReason.RefusedContract,
        improvementConditionRequired: false,
        improvementConditions: null,
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        contractSigningTermDays: 30,
        additionalDispositiveItems: [],
        motives: validSecondRankMotives,
        signatoryName: validSignatoryName,
        ...overrides,
    };
}

export async function reachReadyForDownload(
    concessionaireSelectionDecisionId: string,
    overrides: Partial<UpdateFirstRankedSelectionDecisionDataFormInput> = {},
): Promise<void> {
    const result = await updateConcessionaireSelectionDecisionDataAction(
        buildUpdateConcessionaireSelectionDecisionDataInput(
            concessionaireSelectionDecisionId,
            overrides,
        ),
    );
    expectSuccessResult(result);
}

export async function reachSecondRankedReadyForDownload(
    concessionaireSelectionDecisionId: string,
    overrides: Partial<UpdateSecondRankedSelectionDecisionDataFormInput> = {},
): Promise<void> {
    const result = await updateConcessionaireSelectionDecisionDataAction(
        buildUpdateSecondRankedSelectionDecisionDataInput(
            concessionaireSelectionDecisionId,
            overrides,
        ),
    );
    expectSuccessResult(result);
}

export const signedDecisionNumber = "CSD-77/2026";
export const signedDecisionDate = new Date("2026-07-01T09:00:00.000Z");
export const signedSecondRankDecisionNumber = "CSD-78/2026";
export const signedSecondRankDecisionDate = new Date(
    "2026-07-15T09:00:00.000Z",
);

// A signed decision reached through the real actions: the data is completed,
// the document for signing is generated and the signed copy is uploaded.
export async function reachSigned(
    concessionaireSelectionDecisionId: string,
): Promise<void> {
    await reachReadyForDownload(concessionaireSelectionDecisionId);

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
        decisionNumber: signedDecisionNumber,
        decisionDate: signedDecisionDate,
    });
    expectSuccessResult(signResult);
}

export async function reachSecondRankedSigned(
    concessionaireSelectionDecisionId: string,
): Promise<void> {
    await reachSecondRankedReadyForDownload(concessionaireSelectionDecisionId);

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
        decisionNumber: signedSecondRankDecisionNumber,
        decisionDate: signedSecondRankDecisionDate,
    });
    expectSuccessResult(signResult);
}
