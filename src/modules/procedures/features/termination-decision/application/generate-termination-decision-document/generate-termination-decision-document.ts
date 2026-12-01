import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import {
    getProcedureOpeningAct,
    type ProcedureOpeningAct,
} from "../../../opening-decision";
import { getProcedure } from "../../../procedure";
// Imported by file path rather than the procedure-publication barrel: that
// feature already depends on the procedure feature, so routing this read
// through its index would drag its whole component tree into the graph.
import { getPublishedProcedureNotices } from "../../../procedure-publication/application/get-published-procedure-notices/get-published-procedure-notices";
import { TerminationDecisionDocumentPdf } from "../../documents/termination-decision-document.pdf";
import {
    getTerminationDecisionDocumentFileName,
    type TerminationApprovalActView,
    type TerminationDecisionDocumentViewModel,
    type TerminationOpeningDecisionView,
} from "../../documents/termination-decision-document-content";
import type { TerminationDecision } from "../../domain/termination-decision";
import { TerminationDecisionDocument } from "../../domain/termination-decision-document";
import {
    type TerminationDecisionDocumentType as DocumentType,
    TerminationDecisionDocumentType,
} from "../../domain/termination-decision-document-type";
import { terminationDecisionDocumentRepository } from "../../infrastructure/termination-decision-document-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

export type GenerateTerminationDecisionDocumentResult = {
    readonly terminationDecisionDocumentId: string;
    readonly documentId: string;
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
};

export async function generateTerminationDecisionDocumentUseCase(
    terminationDecision: TerminationDecision,
    type: DocumentType,
): Promise<Result<GenerateTerminationDecisionDocumentResult>> {
    const gateResult = terminationDecision.ensureCanGenerateDocument(type);
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const procedure = await getProcedure(terminationDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const [concedent, openingAct, notices] = await Promise.all([
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        getProcedureOpeningAct(procedure.id),
        getPublishedProcedureNotices(procedure.publicationOwningProcedureId),
    ]);
    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const viewModel: TerminationDecisionDocumentViewModel = {
        concedentName: procedure.concedentName,
        concessionName: procedure.concessionName,
        terminationDecisionType: terminationDecision.terminationDecisionType,
        terminationLegalBasis: terminationDecision.terminationLegalBasis,
        additionalLegalBasis: terminationDecision.additionalLegalBasis,
        approvalAct: toApprovalActView(terminationDecision),
        factualCircumstances: terminationDecision.factualCircumstances,
        motives: terminationDecision.motives,
        additionalDispositiveItems:
            terminationDecision.additionalDispositiveItems,
        openingDecision: toOpeningDecisionView(openingAct),
        openingNotice: notices.openingNotice,
        correctionNotices: notices.correctionNotices,
        newProcedureConcessionName:
            terminationDecision.newProcedureConcessionName,
        newProcedureOpeningNoticeType:
            terminationDecision.newProcedureOpeningNoticeType,
        hasContractEntryConditions:
            terminationDecision.hasContractEntryConditions ?? false,
        contractEntryConditions: terminationDecision.contractEntryConditions,
        repeatProcedureConditionType:
            terminationDecision.repeatProcedureConditionType,
        openingNoticeChanges: terminationDecision.openingNoticeChanges.map(
            (change) => ({
                sectionReference: change.noticeSectionReference,
                oldText: change.oldText,
                newText: change.newText,
            }),
        ),
        documentationChanges: terminationDecision.documentationChanges.map(
            (change) => ({
                sectionReference: change.documentSectionReference,
                oldText: change.oldText,
                newText: change.newText,
            }),
        ),
        signatoryName: terminationDecision.signatoryName,
    };

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.generateTerminationDecisionDocument,
    });

    const pdfBuffer = await renderPdfToBuffer(
        TerminationDecisionDocumentPdf({ viewModel }),
    );

    const documentResult = await documentService.createGeneratedDocument({
        body: pdfBuffer,
        name: getTerminationDecisionDocumentFileName(
            type,
            concedent.concedentType,
            terminationDecision.terminationDecisionType,
        ),
        contentType: "application/pdf",
        scopeId: terminationDecision.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const documentId = documentResult.value.documentId;

    const createResult = TerminationDecisionDocument.create({
        terminationDecisionId: terminationDecision.id,
        type,
        documentId,
    });
    if (!createResult.isSuccess) {
        await compensateFailedDocumentPersistence(documentId);
        return createResult;
    }
    const terminationDecisionDocument =
        createResult.value.terminationDecisionDocument;

    const previousStatus = terminationDecision.status;
    if (type === TerminationDecisionDocumentType.CouncilApproval) {
        terminationDecision.markSentForApproval();
    }
    if (type === TerminationDecisionDocumentType.ConcedentSignature) {
        terminationDecision.markReadyForSign();
    }
    const advancesStatus = terminationDecision.status !== previousStatus;

    try {
        return await executeInTransaction(async () => {
            const existingActive =
                await terminationDecisionDocumentRepository.findActiveByType(
                    terminationDecision.id,
                    type,
                );

            if (existingActive) {
                existingActive.archive();
                await terminationDecisionDocumentRepository.update(
                    existingActive,
                );
            }

            await terminationDecisionDocumentRepository.create(
                terminationDecisionDocument,
            );

            if (advancesStatus) {
                await terminationDecisionRepository.update(terminationDecision);
            }

            await writeLog({
                procedureId: procedure.id,
                decisionId: terminationDecision.id,
                decisionDocumentId: terminationDecisionDocument.id,
                documentType: type,
            });

            return success({
                terminationDecisionDocumentId: terminationDecisionDocument.id,
                documentId,
                concedentOrganizationId: procedure.concedentOrganizationId,
                procedureId: procedure.id,
            });
        });
    } catch (error) {
        await compensateFailedDocumentPersistence(documentId);
        throw error;
    }
}

async function compensateFailedDocumentPersistence(
    documentId: string,
): Promise<void> {
    try {
        await documentService.deleteById(documentId);
    } catch {
        // Best-effort cleanup: never mask the original persistence failure with a
        // secondary error from removing the orphaned blob and document record.
    }
}

function toApprovalActView(
    terminationDecision: TerminationDecision,
): TerminationApprovalActView | null {
    if (
        terminationDecision.approvalActAuthority === null ||
        terminationDecision.approvalActNumber === null ||
        terminationDecision.approvalActDate === null
    ) {
        return null;
    }

    return {
        authority: terminationDecision.approvalActAuthority,
        number: terminationDecision.approvalActNumber,
        date: terminationDecision.approvalActDate,
    };
}

function toOpeningDecisionView(
    openingAct: ProcedureOpeningAct | null,
): TerminationOpeningDecisionView | null {
    if (
        openingAct?.decisionNumber == null ||
        openingAct.decisionDate === null
    ) {
        return null;
    }

    return {
        kind: openingAct.kind,
        decisionNumber: openingAct.decisionNumber,
        decisionDate: openingAct.decisionDate,
    };
}
