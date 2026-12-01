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
    compensateFailedDocumentPersistence,
    storeDecisionPublicationSnapshot,
} from "../../../../decision-publication-snapshot";
import { getProcedure } from "../../../procedure";
// Imported by file path rather than the procedure-publication barrel: that
// feature's binding resolver already depends on this one, so routing this
// back-edge through its index would make the feature dependency graph cyclic.
import { resolveOpeningDecisionPublicationSnapshot } from "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot";
import { OpeningDecisionDocumentPdf } from "../../documents/opening-decision-document.pdf";
import {
    getOpeningDecisionDocumentFileName,
    type OpeningDecisionApprovalActView,
    type OpeningDecisionDocumentViewModel,
} from "../../documents/opening-decision-document-content";
import type { OpeningDecision } from "../../domain/opening-decision";
import { OpeningDecisionDocument } from "../../domain/opening-decision-document";
import type { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionDocumentType as DocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionDocumentRepository } from "../../infrastructure/opening-decision-document-repository";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

export type GenerateOpeningDecisionDocumentResult = {
    readonly openingDecisionDocumentId: string;
    readonly documentId: string;
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
};

export async function generateOpeningDecisionDocumentUseCase(
    openingDecision: OpeningDecision,
    type: OpeningDecisionDocumentType,
): Promise<Result<GenerateOpeningDecisionDocumentResult>> {
    const gateResult = openingDecision.ensureCanGenerateDocument(type);
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const procedure = await getProcedure(openingDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const concedent = await getConcedentOrganizationNameAndType(
        procedure.concedentOrganizationId,
    );
    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const viewModel: OpeningDecisionDocumentViewModel = {
        documentType: type,
        concedentType: concedent.concedentType,
        isJointProcedure: procedure.isJointProcedure,
        concedentName: procedure.concedentName,
        concessionName: procedure.concessionName,
        announcementType: openingDecision.announcementType,
        additionalLegalBasis: openingDecision.additionalLegalBasis,
        approvalAct: toApprovalActView(openingDecision),
        hasEntryConditions: openingDecision.hasEntryConditions ?? false,
        entryConditions: openingDecision.entryConditions,
        additionalOperativeClauses: openingDecision.additionalOperativeClauses,
        signatoryName: openingDecision.signatoryName,
    };

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.generateOpeningDecisionDocument,
    });

    // The notice is rendered alongside the decision because a version and the
    // publication it describes are one artifact; a render that fails takes the
    // whole generation with it rather than leaving a version that quietly has no
    // notice beside it.
    const [pdfBuffer, snapshotResult] = await Promise.all([
        renderPdfToBuffer(OpeningDecisionDocumentPdf({ viewModel })),
        resolveOpeningDecisionPublicationSnapshot(procedure),
    ]);
    if (!snapshotResult.isSuccess) {
        return snapshotResult;
    }
    // For the same reason there is no version without its notice: the concedent
    // creates the publication first. Nothing has been uploaded at this point, so
    // refusing here costs only the render the interface already tried to avoid.
    const snapshot = snapshotResult.value;
    if (snapshot === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.decisionRequiresPublication,
        });
    }

    const documentResult = await documentService.createGeneratedDocument({
        body: pdfBuffer,
        name: getOpeningDecisionDocumentFileName(type, concedent.concedentType),
        contentType: "application/pdf",
        scopeId: openingDecision.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const documentId = documentResult.value.documentId;
    const createdDocumentIds = [documentId];

    const storedSnapshotResult = await storeDecisionPublicationSnapshot(
        snapshot,
        openingDecision.id,
    );
    if (!storedSnapshotResult.isSuccess) {
        await compensateFailedDocumentPersistence(createdDocumentIds);
        return storedSnapshotResult;
    }
    const { publicationDocumentId } = storedSnapshotResult.value;
    createdDocumentIds.push(...storedSnapshotResult.value.createdDocumentIds);

    const createResult = OpeningDecisionDocument.create({
        openingDecisionId: openingDecision.id,
        type,
        documentId,
        publicationDocumentId,
    });
    if (!createResult.isSuccess) {
        await compensateFailedDocumentPersistence(createdDocumentIds);
        return createResult;
    }
    const openingDecisionDocument = createResult.value.openingDecisionDocument;

    const existingActive =
        await openingDecisionDocumentRepository.findActiveByType(
            openingDecision.id,
            type,
        );
    existingActive?.archive();

    const previousStatus = openingDecision.status;
    if (type === DocumentType.CouncilApproval) {
        openingDecision.markSentForApproval();
    }
    if (type === DocumentType.ConcedentSignature) {
        openingDecision.markReadyForSign();
    }
    const advancesStatus = openingDecision.status !== previousStatus;

    try {
        return await executeInTransaction(async () => {
            if (existingActive) {
                await openingDecisionDocumentRepository.update(existingActive);
            }

            await openingDecisionDocumentRepository.create(
                openingDecisionDocument,
            );

            if (advancesStatus) {
                await openingDecisionRepository.update(openingDecision);
            }

            await writeLog({
                procedureId: procedure.id,
                decisionId: openingDecision.id,
                decisionDocumentId: openingDecisionDocument.id,
                documentType: type,
            });

            return success({
                openingDecisionDocumentId: openingDecisionDocument.id,
                documentId,
                concedentOrganizationId: procedure.concedentOrganizationId,
                procedureId: procedure.id,
            });
        });
    } catch (error) {
        await compensateFailedDocumentPersistence(createdDocumentIds);
        throw error;
    }
}

function toApprovalActView(
    openingDecision: OpeningDecision,
): OpeningDecisionApprovalActView | null {
    if (
        openingDecision.approvalActAuthority === null ||
        openingDecision.approvalActNumber === null ||
        openingDecision.approvalActDate === null
    ) {
        return null;
    }

    return {
        authority: openingDecision.approvalActAuthority,
        number: openingDecision.approvalActNumber,
        date: openingDecision.approvalActDate,
    };
}
