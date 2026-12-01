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
import { getProcedure } from "../../../procedure";
import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import {
    isSignedConcessionaireSelectionDecisionAllowedContentType,
    signedConcessionaireSelectionDecisionMaxSizeBytes,
} from "../../domain/signed-concessionaire-selection-decision-document";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import type { SignConcessionaireSelectionDecisionInput } from "./sign-concessionaire-selection-decision.validation";

const operationTypeByKind: Record<
    ConcessionaireSelectionDecisionKind,
    ApplicationLogOperationType
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        applicationLogOperationType.signSelectionDecision,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        applicationLogOperationType.signSecondRankSelectionDecision,
};

export async function signConcessionaireSelectionDecisionUseCase(
    decision: ConcessionaireSelectionDecision,
    input: SignConcessionaireSelectionDecisionInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const [procedure, attachResult] = await Promise.all([
        getProcedure(decision.procedureId),
        documentService.validateForAttach({
            documentId: input.signedDocumentId,
            scopeId: decision.id,
        }),
    ]);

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

    if (!attachResult.isSuccess) {
        return attachResult;
    }

    const signedDocument = attachResult.value;
    if (
        !isSignedConcessionaireSelectionDecisionAllowedContentType(
            signedDocument.contentType,
        )
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileInvalidType,
        });
    }

    if (
        signedDocument.size > signedConcessionaireSelectionDecisionMaxSizeBytes
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileTooLarge,
        });
    }

    const signResult = decision.sign({
        signedDocumentId: input.signedDocumentId,
        decisionNumber: input.decisionNumber,
        decisionDate: input.decisionDate,
    });
    if (!signResult.isSuccess) {
        return signResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: operationTypeByKind[decision.kind],
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await concessionaireSelectionDecisionRepository.updateIfUnchanged(
                decision,
            ))
        ) {
            return false;
        }

        await writeLog({
            procedureId: procedure.id,
            decisionId: decision.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors
                    .concessionaireSelectionDecisionCannotBeSigned,
        });
    }

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
