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
// Imported by file path rather than the procedure-publication barrel: that
// feature's binding resolver already depends on this one, so routing this
// back-edge through its index would make the feature dependency graph cyclic.
import { hasOpeningDecisionPublication } from "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot";
import { getLegalBasisConcedentClause } from "../../documents/opening-decision-document-content";
import type { OpeningDecisionEntryCondition } from "../../domain/opening-decision";
import { OpeningDecision } from "../../domain/opening-decision";
import {
    getAllowedAnnouncementTypes,
    type OpeningDecisionAnnouncementType,
} from "../../domain/opening-decision-announcement-type";
import type { OpeningDecisionDocumentStatus } from "../../domain/opening-decision-document-status";
import type { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import type { OpeningDecisionStatus } from "../../domain/opening-decision-status";
import { openingDecisionDocumentReadOnlyRepository } from "../../infrastructure/opening-decision-document-read-only-repository";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

export interface OpeningDecisionDocumentView {
    readonly id: string;
    readonly type: OpeningDecisionDocumentType;
    readonly status: OpeningDecisionDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
}

export interface OpeningDecisionView {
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
        readonly status: OpeningDecisionStatus;
        readonly isForProcedureAboveEuropeanThreshold: boolean;
        readonly legalBasisBase: string;
        readonly legalBasisArt17: string;
        readonly approvesDocumentation: string;
        readonly appealText: string;
        readonly announcementType: OpeningDecisionAnnouncementType | null;
        readonly additionalLegalBasis: string | null;
        readonly hasEntryConditions: boolean | null;
        readonly entryConditions: readonly OpeningDecisionEntryCondition[];
        readonly additionalOperativeClauses: readonly string[];
        readonly approvalActAuthority: string | null;
        readonly approvalActNumber: string | null;
        readonly approvalActDate: Date | null;
        readonly signatoryName: string | null;
        readonly signedOpeningDecisionDocumentId: string | null;
        readonly decisionNumber: string | null;
        readonly decisionDate: Date | null;
        readonly allowedAnnouncementTypes: readonly OpeningDecisionAnnouncementType[];
    };
    readonly documents: readonly OpeningDecisionDocumentView[];
    readonly concedentType: ConcedentType;
    // False blocks generation, and the interface says so before the concedent
    // spends a round trip on it.
    readonly hasPublication: boolean;
}

export async function getOpeningDecisionView(
    procedureId: string,
): Promise<Result<OpeningDecisionView>> {
    const [procedure, decision] = await Promise.all([
        getProcedure(procedureId),
        openingDecisionRepository.findByProcedureId(procedureId),
    ]);

    if (!procedure || !decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const [documents, concedent, hasPublication] = await Promise.all([
        openingDecisionDocumentReadOnlyRepository.findAllByOpeningDecisionId(
            decision.id,
        ),
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        hasOpeningDecisionPublication(procedure.id),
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
            isForProcedureAboveEuropeanThreshold:
                decision.isForProcedureAboveEuropeanThreshold,
            legalBasisBase: OpeningDecision.legalBasisBase,
            legalBasisArt17: getLegalBasisConcedentClause({
                concedentType: concedent.concedentType,
                isJointProcedure: procedure.isJointProcedure,
            }),
            approvesDocumentation: OpeningDecision.approvesDocumentation,
            appealText: OpeningDecision.appealText,
            announcementType: decision.announcementType,
            additionalLegalBasis: decision.additionalLegalBasis,
            hasEntryConditions: decision.hasEntryConditions,
            entryConditions: decision.entryConditions,
            additionalOperativeClauses: decision.additionalOperativeClauses,
            approvalActAuthority: decision.approvalActAuthority,
            approvalActNumber: decision.approvalActNumber,
            approvalActDate: decision.approvalActDate,
            signatoryName: decision.signatoryName,
            signedOpeningDecisionDocumentId:
                decision.signedOpeningDecisionDocumentId,
            decisionNumber: decision.decisionNumber,
            decisionDate: decision.decisionDate,
            allowedAnnouncementTypes: getAllowedAnnouncementTypes(
                decision.isForProcedureAboveEuropeanThreshold,
            ),
        },
        documents: documents.map((document) => ({
            id: document.id,
            type: document.type,
            status: document.status,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt,
        })),
        concedentType: concedent.concedentType,
        hasPublication,
    });
}
