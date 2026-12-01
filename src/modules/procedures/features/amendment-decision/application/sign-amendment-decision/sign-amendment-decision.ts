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
import { getProcedure } from "../../../procedure";
import type { AmendmentDecision } from "../../domain/amendment-decision";
import {
    isSignedAmendmentDecisionAllowedContentType,
    signedAmendmentDecisionMaxSizeBytes,
} from "../../domain/signed-amendment-decision-document";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import type { SignAmendmentDecisionInput } from "./sign-amendment-decision.validation";

export async function signAmendmentDecisionUseCase(
    amendmentDecision: AmendmentDecision,
    input: SignAmendmentDecisionInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const [procedure, attachResult] = await Promise.all([
        getProcedure(amendmentDecision.procedureId),
        documentService.validateForAttach({
            documentId: input.signedDocumentId,
            scopeId: amendmentDecision.id,
        }),
    ]);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    if (!attachResult.isSuccess) {
        return attachResult;
    }

    const signedDocument = attachResult.value;
    if (
        !isSignedAmendmentDecisionAllowedContentType(signedDocument.contentType)
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileInvalidType,
        });
    }

    if (signedDocument.size > signedAmendmentDecisionMaxSizeBytes) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileTooLarge,
        });
    }

    const signResult = amendmentDecision.sign({
        signedDocumentId: input.signedDocumentId,
        decisionNumber: input.decisionNumber,
        decisionDate: input.decisionDate,
    });
    if (!signResult.isSuccess) {
        return signResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.signAmendmentDecision,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await amendmentDecisionRepository.updateIfUnchanged(
                amendmentDecision,
            ))
        ) {
            return false;
        }

        await writeLog({
            procedureId: procedure.id,
            decisionId: amendmentDecision.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.amendmentDecisionCannotBeSigned,
        });
    }

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
