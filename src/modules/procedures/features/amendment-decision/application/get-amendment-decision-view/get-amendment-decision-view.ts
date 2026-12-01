import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure, type Procedure } from "../../../procedure";
// Imported by file path rather than the procedure-publication barrel: that
// feature's binding resolver already depends on the opening-decision feature, so
// routing decision snapshots through its index would make the feature dependency
// graph cyclic.
import {
    amendmentDecisionPublicationProcedureId,
    hasAmendmentDecisionPublication,
} from "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot";
import { getLegalBasisConcedentClause } from "../../documents/amendment-decision-document-content";
import {
    AmendmentDecision,
    type DocumentationChange,
} from "../../domain/amendment-decision";
import type { AmendmentDecisionDocumentStatus } from "../../domain/amendment-decision-document-status";
import type { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";
import { amendmentDecisionDocumentReadOnlyRepository } from "../../infrastructure/amendment-decision-document-read-only-repository";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import { getProcedureOfficialId } from "../get-procedure-official-id/get-procedure-official-id";

export interface AmendmentDecisionDocumentView {
    readonly id: string;
    readonly status: AmendmentDecisionDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
}

export interface AmendmentDecisionView {
    readonly procedure: Pick<
        Procedure,
        | "id"
        | "amendmentOfProcedureId"
        | "concedentOrganizationId"
        | "concessionName"
        | "status"
    >;
    readonly decision: {
        readonly id: string;
        readonly status: AmendmentDecisionStatus;
        readonly isSigned: boolean;
        readonly legalBasisBase: string;
        readonly legalBasisArt17: string | null;
        readonly appealText: string;
        readonly concessionName: string;
        readonly procedureOfficialId: string | null;
        readonly legalBasisCorrection: readonly AmendmentDecisionLegalBasis[];
        readonly additionalLegalBasis: string | null;
        readonly factualCircumstances: string | null;
        readonly hasDocumentationChanges: boolean | null;
        readonly documentationChanges: readonly DocumentationChange[];
        readonly additionalDispositiveItems: readonly string[];
        readonly signatoryName: string | null;
        readonly signedAmendmentDecisionDocumentId: string | null;
        readonly decisionNumber: string | null;
        readonly decisionDate: Date | null;
    };
    readonly documents: readonly AmendmentDecisionDocumentView[];
    // False blocks generation, and the interface says so before the concedent
    // spends a round trip on it.
    readonly hasPublication: boolean;
    readonly publicationProcedureId: string;
}

export async function getAmendmentDecisionView(
    amendmentDecisionId: string,
): Promise<Result<AmendmentDecisionView>> {
    const decision =
        await amendmentDecisionRepository.findById(amendmentDecisionId);

    if (!decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const procedure = await getProcedure(decision.procedureId);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageAmendmentDecision(decision);

    const [
        documents,
        concedent,
        procedureOfficialId,
        hasPublication,
        publicationProcedureId,
    ] = await Promise.all([
        amendmentDecisionDocumentReadOnlyRepository.findAllByAmendmentDecisionId(
            decision.id,
        ),
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        getProcedureOfficialId(procedure),
        hasAmendmentDecisionPublication(procedure),
        amendmentDecisionPublicationProcedureId(procedure),
    ]);

    return success({
        procedure: {
            id: procedure.id,
            amendmentOfProcedureId: procedure.amendmentOfProcedureId,
            concedentOrganizationId: procedure.concedentOrganizationId,
            concessionName: procedure.concessionName,
            status: procedure.status,
        },
        decision: {
            id: decision.id,
            status: decision.status,
            isSigned: decision.status === AmendmentDecisionStatus.Signed,
            legalBasisBase: AmendmentDecision.legalBasisBase,
            legalBasisArt17: concedent
                ? getLegalBasisConcedentClause({
                      concedentType: concedent.concedentType,
                      isJointProcedure: procedure.isJointProcedure,
                  })
                : null,
            appealText: AmendmentDecision.appealText,
            concessionName: procedure.concessionName,
            procedureOfficialId,
            legalBasisCorrection: decision.legalBasisCorrection,
            additionalLegalBasis: decision.additionalLegalBasis,
            factualCircumstances: decision.factualCircumstances,
            hasDocumentationChanges: decision.hasDocumentationChanges,
            documentationChanges: decision.documentationChanges,
            additionalDispositiveItems: decision.additionalDispositiveItems,
            signatoryName: decision.signatoryName,
            signedAmendmentDecisionDocumentId:
                decision.signedAmendmentDecisionDocumentId,
            decisionNumber: decision.decisionNumber,
            decisionDate: decision.decisionDate,
        },
        documents: documents.map((document) => ({
            id: document.id,
            status: document.status,
            createdAt: document.createdAt,
            updatedAt: document.updatedAt,
        })),
        hasPublication,
        publicationProcedureId,
    });
}
