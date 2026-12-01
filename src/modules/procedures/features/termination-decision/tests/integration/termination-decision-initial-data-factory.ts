import { documentService } from "@/building-blocks/document";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createTerminationDecisionAction } from "../../application/create-termination-decision/create-termination-decision.action";
import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { signTerminationDecisionAction } from "../../application/sign-termination-decision/sign-termination-decision.action";
import { updateTerminationDecisionApprovalActDataAction } from "../../application/update-termination-decision-approval-act-data/update-termination-decision-approval-act-data.action";
import { updateTerminationDecisionInitialDataAction } from "../../application/update-termination-decision-initial-data/update-termination-decision-initial-data.action";
import type { UpdateTerminationDecisionInitialDataFormInput } from "../../application/update-termination-decision-initial-data/update-termination-decision-initial-data.validation";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";

export const TERMINATION_DECISION_NUMBER = "TD-42/2026";
export const TERMINATION_DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");
export const TERMINATION_FACTUAL_CIRCUMSTANCES =
    "Отпаднала е необходимостта от концесията.";
export const TERMINATION_MOTIVES = "Мотиви за прекратяване на процедурата.";

export type LiveProcedureWithTerminationDecision = {
    readonly concedentId: string;
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly procedureId: string;
    readonly publicationNumber: string;
    readonly terminationDecisionId: string;
};

// Every spec's procedure gets its own registry file number so assertions on one
// spec's number cannot match another's. Mirrors the official Lot ID shape
// `1[G][S][P]-[sequence]/DD.MM.YYYY` (ДТС §9.2.2.4) with a unique sequence.
function uniquePublicationNumber(): string {
    const sequence = globalThis.crypto
        .randomUUID()
        .replace(/\D/g, "")
        .slice(0, 9)
        .padEnd(9, "0");

    return `1127-${sequence}/11.07.2025`;
}

// Every optional field gets a distinct, valid, non-default value, so an
// assertion that a copy carried a field cannot pass on a field that was
// dropped back to its default.
async function fillCompleteBasicData(
    procedureId: string,
    concessionName: string,
): Promise<void> {
    const seededSettlement = settlements.all[0];
    const result = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: true,
        isReservedConcession: true,
        subjectShortDescription: "Subject description ".repeat(3),
        cpvMain: cpvCodes.all[0].id,
        cpvAdditional: [cpvCodes.all[1].id, cpvCodes.all[2].id],
        businessActivities: [
            {
                key: createUuid(),
                description: "Operation and maintenance of the parking lot.",
            },
        ],
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: nutsCodes.all[0].id,
        objectShortDescription: "Object description ".repeat(3),
        concessionTerritory: "Coastal territory sector nine.",
        hasAccessories: true,
        accessoriesDescription: "Two lighthouses and a pier.",
        geoLat: 42.5,
        geoLng: 23.25,
        estimatedValueEur: 1_250_000.75,
        maxDurationMonths: 120,
        durationCanChangeByOffer: true,
        procedureType: ProcedureType.Open,
        submissionDeadline: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        awardCriteria: [
            { criterionName: "Price", relativeWeight: 60 },
            { criterionName: "Quality", relativeWeight: 40 },
        ],
        euFunded: true,
        euProjectInfo: "EU cohesion operational programme 2021-2027.",
    });
    expectSuccessResult(result);
}

// A procedure open for submission with a fresh termination decision — the state
// every termination spec starts from. Reaching a published status through the
// Server Actions requires the full TED publication flow, so the status and the
// registry file number are set directly.
export async function createLiveProcedureWithTerminationDecision(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold?: boolean;
    readonly concedentType?: ConcedentType;
    // Fills the basic-data step before the procedure opens, for the specs that
    // assert what a repeat procedure inherits from the terminated one.
    readonly withCompleteBasicData?: boolean;
}): Promise<LiveProcedureWithTerminationDecision> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        concedentType: options.concedentType,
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
    const { procedureId } = createResult.value;

    if (options.withCompleteBasicData) {
        await fillCompleteBasicData(procedureId, options.concessionName);
    }

    const publicationNumber = uniquePublicationNumber();
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        publicationNumber,
    );

    const terminationResult = await createTerminationDecisionAction({
        procedureId,
    });
    expectSuccessResult(terminationResult);

    return {
        concedentId: concedent.concedentId,
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
        procedureId,
        publicationNumber,
        terminationDecisionId: terminationResult.value.terminationDecisionId,
    };
}

export function buildInitialDataInput(
    terminationDecisionId: string,
    overrides: Partial<UpdateTerminationDecisionInitialDataFormInput> = {},
): UpdateTerminationDecisionInitialDataFormInput {
    return {
        terminationDecisionId,
        terminationDecisionType: TerminationDecisionType.TerminateOnly,
        terminationLegalBasis: TerminationLegalBasis.Art117_1_1,
        additionalLegalBasis: null,
        factualCircumstances: TERMINATION_FACTUAL_CIRCUMSTANCES,
        motives: TERMINATION_MOTIVES,
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: [],
        repeatProcedureConditionType: null,
        openingNoticeChanges: [],
        documentationChanges: [],
        ...overrides,
    };
}

export async function reachReadyForApproval(
    terminationDecisionId: string,
    overrides: Partial<UpdateTerminationDecisionInitialDataFormInput> = {},
): Promise<void> {
    const result = await updateTerminationDecisionInitialDataAction(
        buildInitialDataInput(terminationDecisionId, overrides),
    );
    expectSuccessResult(result);
}

export async function reachApproved(
    terminationDecisionId: string,
    overrides: Partial<UpdateTerminationDecisionInitialDataFormInput> = {},
): Promise<void> {
    await reachReadyForApproval(terminationDecisionId, overrides);

    const councilApproval = await generateTerminationDecisionDocumentAction({
        terminationDecisionId,
        type: TerminationDecisionDocumentType.CouncilApproval,
    });
    expectSuccessResult(councilApproval);

    const approvalActResult =
        await updateTerminationDecisionApprovalActDataAction({
            terminationDecisionId,
            approvalActAuthority: "Общински съвет",
            approvalActNumber: "RA-123/2026",
            approvalActDate: new Date("2026-06-25T00:00:00.000Z"),
            signatoryName: "Иван Петров",
        });
    expectSuccessResult(approvalActResult);
}

export async function reachReadyForSign(
    terminationDecisionId: string,
    overrides: Partial<UpdateTerminationDecisionInitialDataFormInput> = {},
): Promise<void> {
    await reachApproved(terminationDecisionId, overrides);

    const concedentSignature = await generateTerminationDecisionDocumentAction({
        terminationDecisionId,
        type: TerminationDecisionDocumentType.ConcedentSignature,
    });
    expectSuccessResult(concedentSignature);
}

export async function reachSigned(
    terminationDecisionId: string,
    overrides: Partial<UpdateTerminationDecisionInitialDataFormInput> = {},
    signature: {
        readonly decisionNumber: string;
        readonly decisionDate: Date;
    } = {
        decisionNumber: TERMINATION_DECISION_NUMBER,
        decisionDate: TERMINATION_DECISION_DATE,
    },
): Promise<void> {
    await reachReadyForSign(terminationDecisionId, overrides);

    const signedDocumentId = await uploadSignedTerminationDocument({
        scopeId: terminationDecisionId,
        contentType: "application/pdf",
    });

    const signResult = await signTerminationDecisionAction({
        terminationDecisionId,
        signedDocumentId,
        ...signature,
    });
    expectSuccessResult(signResult);
}

export async function uploadSignedTerminationDocument(options: {
    readonly scopeId: string | null;
    readonly contentType: string;
    readonly sizeBytes?: number;
}): Promise<string> {
    const body =
        options.sizeBytes == null
            ? Buffer.from("signed termination decision content")
            : Buffer.alloc(options.sizeBytes);
    const result = await documentService.createGeneratedDocument({
        body,
        name: "signed-termination-decision.pdf",
        contentType: options.contentType,
        scopeId: options.scopeId,
    });
    expectSuccessResult(result);

    return result.value.documentId;
}
