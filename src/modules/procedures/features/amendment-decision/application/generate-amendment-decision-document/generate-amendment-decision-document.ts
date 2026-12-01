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
// feature's binding resolver already depends on the opening-decision feature,
// so routing decision snapshots through its index would make the feature
// dependency graph cyclic.
import { resolveAmendmentDecisionPublicationSnapshot } from "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot";
import { AmendmentDecisionDocumentPdf } from "../../documents/amendment-decision-document.pdf";
import {
    type AmendmentDecisionDocumentViewModel,
    amendmentDecisionDocumentFileName,
} from "../../documents/amendment-decision-document-content";
import type { AmendmentDecision } from "../../domain/amendment-decision";
import { AmendmentDecisionDocument } from "../../domain/amendment-decision-document";
import { amendmentDecisionDocumentRepository } from "../../infrastructure/amendment-decision-document-repository";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import { getProcedureOfficialId } from "../get-procedure-official-id/get-procedure-official-id";

export type GenerateAmendmentDecisionDocumentResult = {
    readonly amendmentDecisionDocumentId: string;
    readonly documentId: string;
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
};

export async function generateAmendmentDecisionDocumentUseCase(
    amendmentDecision: AmendmentDecision,
): Promise<Result<GenerateAmendmentDecisionDocumentResult>> {
    const gateResult = amendmentDecision.ensureCanGenerateDocument();
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const procedure = await getProcedure(amendmentDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const [concedent, procedureOfficialId] = await Promise.all([
        getConcedentOrganizationNameAndType(procedure.concedentOrganizationId),
        getProcedureOfficialId(procedure),
    ]);
    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }
    // The registry file number is a mandatory field of the signed decision, so
    // an unresolvable one fails loudly instead of rendering a blank.
    if (procedureOfficialId === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.missingRegistryFileNumber,
        });
    }

    const viewModel: AmendmentDecisionDocumentViewModel = {
        concedentName: procedure.concedentName,
        concedentType: concedent.concedentType,
        isJointProcedure: procedure.isJointProcedure,
        concessionName: procedure.concessionName,
        procedureOfficialId,
        legalBasisCorrection: amendmentDecision.legalBasisCorrection,
        additionalLegalBasis: amendmentDecision.additionalLegalBasis,
        factualCircumstances: amendmentDecision.factualCircumstances,
        hasDocumentationChanges:
            amendmentDecision.hasDocumentationChanges ?? false,
        documentationChanges: amendmentDecision.documentationChanges,
        additionalDispositiveItems:
            amendmentDecision.additionalDispositiveItems,
        signatoryName: amendmentDecision.signatoryName,
    };

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.generateAmendmentDecisionDocument,
    });

    // The corrigendum is rendered alongside the decision because a version and
    // the publication it describes are one artifact; a render that fails takes
    // the whole generation with it rather than leaving a version that quietly
    // has no notice beside it.
    const [pdfBuffer, snapshotResult] = await Promise.all([
        renderPdfToBuffer(AmendmentDecisionDocumentPdf({ viewModel })),
        resolveAmendmentDecisionPublicationSnapshot(procedure, {
            hasDocumentationChanges: amendmentDecision.hasDocumentationChanges,
            documentationChanges: amendmentDecision.documentationChanges,
        }),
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
        name: amendmentDecisionDocumentFileName,
        contentType: "application/pdf",
        scopeId: amendmentDecision.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const documentId = documentResult.value.documentId;
    const createdDocumentIds = [documentId];

    const storedSnapshotResult = await storeDecisionPublicationSnapshot(
        snapshot,
        amendmentDecision.id,
    );
    if (!storedSnapshotResult.isSuccess) {
        await compensateFailedDocumentPersistence(createdDocumentIds);
        return storedSnapshotResult;
    }
    const { publicationDocumentId } = storedSnapshotResult.value;
    createdDocumentIds.push(...storedSnapshotResult.value.createdDocumentIds);

    const createResult = AmendmentDecisionDocument.create({
        amendmentDecisionId: amendmentDecision.id,
        documentId,
        publicationDocumentId,
    });
    if (!createResult.isSuccess) {
        await compensateFailedDocumentPersistence(createdDocumentIds);
        return createResult;
    }
    const amendmentDecisionDocument =
        createResult.value.amendmentDecisionDocument;

    const previousStatus = amendmentDecision.status;
    amendmentDecision.markReadyForSign();
    const advancesStatus = amendmentDecision.status !== previousStatus;

    try {
        return await executeInTransaction(async () => {
            const existingActive =
                await amendmentDecisionDocumentRepository.findActive(
                    amendmentDecision.id,
                );
            existingActive?.archive();

            if (existingActive) {
                await amendmentDecisionDocumentRepository.update(
                    existingActive,
                );
            }

            await amendmentDecisionDocumentRepository.create(
                amendmentDecisionDocument,
            );

            if (advancesStatus) {
                await amendmentDecisionRepository.update(amendmentDecision);
            }

            await writeLog({
                procedureId: procedure.id,
                decisionId: amendmentDecision.id,
                decisionDocumentId: amendmentDecisionDocument.id,
            });

            return success({
                amendmentDecisionDocumentId: amendmentDecisionDocument.id,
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
