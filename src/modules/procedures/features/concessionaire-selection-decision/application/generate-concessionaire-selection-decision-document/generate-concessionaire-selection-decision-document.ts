import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type ApplicationLogOperationType,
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
import { getProcedureOpeningAct } from "../../../opening-decision";
import { getProcedure } from "../../../procedure";
import { ConcessionaireSelectionDecisionDocumentPdf } from "../../documents/concessionaire-selection-decision-document.pdf";
import {
    type ConcessionaireSelectionDecisionDocumentViewModel,
    type ConcessionaireSelectionOpeningDecisionView,
    type ConcessionaireSelectionPreviousAwardDecisionView,
    getConcessionaireSelectionDecisionDocumentFileName,
} from "../../documents/concessionaire-selection-decision-document-content";
import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionDocument } from "../../domain/concessionaire-selection-decision-document";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { concessionaireSelectionDecisionDocumentRepository } from "../../infrastructure/concessionaire-selection-decision-document-repository";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

export type GenerateConcessionaireSelectionDecisionDocumentResult = {
    readonly concessionaireSelectionDecisionDocumentId: string;
    readonly documentId: string;
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
};

const operationTypeByKind: Record<
    ConcessionaireSelectionDecisionKind,
    ApplicationLogOperationType
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        applicationLogOperationType.generateSelectionDecisionDocument,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        applicationLogOperationType.generateSecondRankSelectionDecisionDocument,
};

export async function generateConcessionaireSelectionDecisionDocumentUseCase(
    decision: ConcessionaireSelectionDecision,
): Promise<Result<GenerateConcessionaireSelectionDecisionDocumentResult>> {
    const gateResult = decision.ensureCanGenerateDocument();
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const procedure = await getProcedure(decision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const openResult = procedure.ensureOpen();
    if (!openResult.isSuccess) {
        return openResult;
    }

    const [concedent, openingAct, previousAwardDecision] = await Promise.all([
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        getProcedureOpeningAct(procedure.id),
        decision.isSecondRanked
            ? concessionaireSelectionDecisionRepository.findByProcedureIdAndKind(
                  procedure.id,
                  ConcessionaireSelectionDecisionKind.FirstRanked,
              )
            : null,
    ]);
    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const viewModelResult = buildViewModel({
        decision,
        concedentType: concedent.concedentType,
        isJointProcedure: procedure.isJointProcedure,
        concedentName: procedure.concedentName,
        concessionName: procedure.concessionName,
        openingDecision:
            openingAct?.decisionNumber && openingAct.decisionDate
                ? {
                      kind: openingAct.kind,
                      decisionNumber: openingAct.decisionNumber,
                      decisionDate: openingAct.decisionDate,
                  }
                : null,
        previousAwardDecision:
            previousAwardDecision?.decisionNumber &&
            previousAwardDecision.decisionDate
                ? {
                      decisionNumber: previousAwardDecision.decisionNumber,
                      decisionDate: previousAwardDecision.decisionDate,
                  }
                : null,
    });
    if (!viewModelResult.isSuccess) {
        return viewModelResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: operationTypeByKind[decision.kind],
    });

    const pdfBuffer = await renderPdfToBuffer(
        ConcessionaireSelectionDecisionDocumentPdf({
            viewModel: viewModelResult.value,
        }),
    );

    const documentResult = await documentService.createGeneratedDocument({
        body: pdfBuffer,
        name: getConcessionaireSelectionDecisionDocumentFileName(decision.kind),
        contentType: "application/pdf",
        scopeId: decision.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const documentId = documentResult.value.documentId;

    const createResult = ConcessionaireSelectionDecisionDocument.create({
        concessionaireSelectionDecisionId: decision.id,
        documentId,
    });
    if (!createResult.isSuccess) {
        await compensateFailedDocumentPersistence(documentId);
        return createResult;
    }
    const { concessionaireSelectionDecisionDocument } = createResult.value;

    decision.markReadyForSign();

    try {
        return await executeInTransaction(async () => {
            const existingActive =
                await concessionaireSelectionDecisionDocumentRepository.findActive(
                    decision.id,
                );

            if (existingActive) {
                existingActive.archive();
                await concessionaireSelectionDecisionDocumentRepository.update(
                    existingActive,
                );
            }

            await concessionaireSelectionDecisionDocumentRepository.create(
                concessionaireSelectionDecisionDocument,
            );

            const persisted =
                await concessionaireSelectionDecisionRepository.updateIfUnchanged(
                    decision,
                );
            if (!persisted) {
                throw new ConcessionaireSelectionDecisionChangedError();
            }

            await writeLog({
                procedureId: procedure.id,
                decisionId: decision.id,
                decisionDocumentId: concessionaireSelectionDecisionDocument.id,
            });

            return success({
                concessionaireSelectionDecisionDocumentId:
                    concessionaireSelectionDecisionDocument.id,
                documentId,
                concedentOrganizationId: procedure.concedentOrganizationId,
                procedureId: procedure.id,
            });
        });
    } catch (error) {
        await compensateFailedDocumentPersistence(documentId);

        if (error instanceof ConcessionaireSelectionDecisionChangedError) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.invalidStatusTransition,
            });
        }

        throw error;
    }
}

// Thrown rather than returned as a failure Result: executeInTransaction commits
// whatever its callback resolves with, so only an exception rolls back the
// archive and create writes that precede the optimistic decision update.
class ConcessionaireSelectionDecisionChangedError extends Error {}

// The document is only ever generated in the "for signature by the concedent"
// version, so every field the template renders must be present; a decision that
// passed `ensureCanGenerateDocument` has been through `updateData`, and this
// guard turns any remaining gap into a localized failure rather than a blank.
function buildViewModel({
    decision,
    concedentType,
    isJointProcedure,
    concedentName,
    concessionName,
    openingDecision,
    previousAwardDecision,
}: {
    readonly decision: ConcessionaireSelectionDecision;
    readonly concedentType: ConcessionaireSelectionDecisionDocumentViewModel["concedentType"];
    readonly isJointProcedure: boolean;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly openingDecision: ConcessionaireSelectionOpeningDecisionView | null;
    readonly previousAwardDecision: ConcessionaireSelectionPreviousAwardDecisionView | null;
}): Result<ConcessionaireSelectionDecisionDocumentViewModel> {
    const {
        awardedParticipant,
        concessionValue,
        contractSigningSubject,
        contractSigningTermDays,
        motives,
    } = decision;

    if (
        awardedParticipant === null ||
        concessionValue === null ||
        contractSigningSubject === null ||
        contractSigningTermDays === null ||
        motives === null
    ) {
        return notReadyForDownload();
    }

    const common = {
        concedentType,
        isJointProcedure,
        grantorTitle: concedentName,
        concessionName,
        openingDecision,
        additionalLegalBasis: decision.additionalLegalBasis,
        otherFactualCircumstances: decision.otherFactualCircumstances,
        awardedParticipant,
        technicalFunctionalRequirements:
            decision.technicalFunctionalRequirements,
        concessionValue,
        otherFinancialEconomicRequirements:
            decision.otherFinancialEconomicRequirements,
        legalRequirements: decision.legalRequirements,
        contractSigningSubject,
        contractSigningTermDays,
        additionalDispositiveItems: decision.additionalDispositiveItems,
        motives,
        signatoryName: decision.signatoryName,
        decisionNumber: decision.decisionNumber,
        decisionDate: decision.decisionDate,
    };

    if (!decision.isSecondRanked) {
        const {
            commissionProtocolNumber,
            commissionProtocolDate,
            commissionAppointmentAct,
        } = decision;

        if (
            commissionProtocolNumber === null ||
            commissionProtocolDate === null ||
            commissionAppointmentAct === null
        ) {
            return notReadyForDownload();
        }

        return success({
            ...common,
            kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            commissionAppointmentGrantor: concedentName,
            commissionProtocolNumber,
            commissionProtocolDate,
            commissionAppointmentAct,
        });
    }

    const { secondRankAwardReason, improvementConditionRequired } = decision;

    // The ground sentence cites the previous award decision by number and date.
    // Creating this decision required that one to be signed, and a signed
    // decision always carries both, so a gap here means the data it is derived
    // from is no longer what the document needs.
    if (
        secondRankAwardReason === null ||
        improvementConditionRequired === null ||
        previousAwardDecision === null
    ) {
        return notReadyForDownload();
    }

    return success({
        ...common,
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
        previousAwardDecision,
        secondRankAwardReason,
        improvementConditionRequired,
        improvementConditions: decision.improvementConditions,
    });
}

function notReadyForDownload(): Result<ConcessionaireSelectionDecisionDocumentViewModel> {
    return failure({
        kind: failureKind.state,
        messageKeyword:
            str.procedures.errors
                .concessionaireSelectionDecisionNotReadyForDownload,
    });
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
