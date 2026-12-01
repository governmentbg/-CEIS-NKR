import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { getProcedure, type Procedure } from "../../../procedure";
import type { NewProcedureOpeningNoticeType } from "../../domain/new-procedure-opening-notice-type";
import type { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import type {
    TerminationContractEntryCondition,
    TerminationDocumentationChange,
    TerminationOpeningNoticeChange,
} from "../../domain/termination-decision";
import type { TerminationDecisionDocumentStatus } from "../../domain/termination-decision-document-status";
import type { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import type { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import type { TerminationDecisionType } from "../../domain/termination-decision-type";
import type { TerminationLegalBasis } from "../../domain/termination-legal-basis";
import { terminationDecisionDocumentReadOnlyRepository } from "../../infrastructure/termination-decision-document-read-only-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

export interface TerminationDecisionDocumentView {
    readonly id: string;
    readonly type: TerminationDecisionDocumentType;
    readonly status: TerminationDecisionDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
}

export interface TerminationDecisionView {
    readonly procedure: Pick<
        Procedure,
        | "id"
        | "concedentOrganizationId"
        | "concessionName"
        | "status"
        | "isAboveEuropeanThreshold"
    >;
    readonly decision: {
        readonly id: string;
        readonly status: TerminationDecisionStatus;
        readonly isDeletable: boolean;
        readonly isForProcedureAboveEuropeanThreshold: boolean;
        readonly isForOpenProcedure: boolean;
        readonly terminationDecisionType: TerminationDecisionType | null;
        readonly terminationLegalBasis: TerminationLegalBasis | null;
        readonly additionalLegalBasis: string | null;
        readonly factualCircumstances: string | null;
        readonly motives: string | null;
        readonly additionalDispositiveItems: readonly string[];
        readonly newProcedureConcessionName: string | null;
        readonly newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
        readonly hasContractEntryConditions: boolean | null;
        readonly contractEntryConditions: readonly TerminationContractEntryCondition[];
        readonly repeatProcedureConditionType: RepeatProcedureConditionType | null;
        readonly openingNoticeChanges: readonly TerminationOpeningNoticeChange[];
        readonly documentationChanges: readonly TerminationDocumentationChange[];
        readonly approvalActAuthority: string | null;
        readonly approvalActNumber: string | null;
        readonly approvalActDate: Date | null;
        readonly signatoryName: string | null;
        readonly signedTerminationDecisionDocumentId: string | null;
        readonly decisionNumber: string | null;
        readonly decisionDate: Date | null;
    };
    readonly documents: readonly TerminationDecisionDocumentView[];
    readonly concedentType: ConcedentType;
    // Whether the "Terminate procedure" affordance applies now: the decision is
    // signed and the procedure is still in a status that can be terminated.
    readonly canTerminateProcedure: boolean;
    // Whether terminating also opens a repeat procedure, so the client knows to
    // expect a redirect to the new procedure.
    readonly createsRepeatProcedure: boolean;
}

export async function getTerminationDecisionView(
    procedureId: string,
): Promise<Result<TerminationDecisionView>> {
    const [procedure, decision] = await Promise.all([
        getProcedure(procedureId),
        terminationDecisionRepository.findByProcedureId(procedureId),
    ]);

    if (!procedure || !decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.terminationDecisionNotFound,
        });
    }

    const [documents, concedent] = await Promise.all([
        terminationDecisionDocumentReadOnlyRepository.findAllByTerminationDecisionId(
            decision.id,
        ),
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
    ]);
    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return success({
        procedure: {
            id: procedure.id,
            concedentOrganizationId: procedure.concedentOrganizationId,
            concessionName: procedure.concessionName,
            status: procedure.status,
            isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        },
        decision: {
            id: decision.id,
            status: decision.status,
            isDeletable: decision.isDeletable,
            isForProcedureAboveEuropeanThreshold:
                decision.isForProcedureAboveEuropeanThreshold,
            isForOpenProcedure: decision.isForOpenProcedure,
            terminationDecisionType: decision.terminationDecisionType,
            terminationLegalBasis: decision.terminationLegalBasis,
            additionalLegalBasis: decision.additionalLegalBasis,
            factualCircumstances: decision.factualCircumstances,
            motives: decision.motives,
            additionalDispositiveItems: decision.additionalDispositiveItems,
            newProcedureConcessionName: decision.newProcedureConcessionName,
            newProcedureOpeningNoticeType:
                decision.newProcedureOpeningNoticeType,
            hasContractEntryConditions: decision.hasContractEntryConditions,
            contractEntryConditions: decision.contractEntryConditions,
            repeatProcedureConditionType: decision.repeatProcedureConditionType,
            openingNoticeChanges: decision.openingNoticeChanges,
            documentationChanges: decision.documentationChanges,
            approvalActAuthority: decision.approvalActAuthority,
            approvalActNumber: decision.approvalActNumber,
            approvalActDate: decision.approvalActDate,
            signatoryName: decision.signatoryName,
            signedTerminationDecisionDocumentId:
                decision.signedTerminationDecisionDocumentId,
            decisionNumber: decision.decisionNumber,
            decisionDate: decision.decisionDate,
        },
        documents: documents.map((document) => ({
            id: document.id,
            type: document.type,
            status: document.status,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt,
        })),
        concedentType: concedent.concedentType,
        canTerminateProcedure:
            decision.ensureSigned().isSuccess &&
            procedure.ensureTerminable().isSuccess,
        createsRepeatProcedure: decision.createsRepeatProcedure,
    });
}
