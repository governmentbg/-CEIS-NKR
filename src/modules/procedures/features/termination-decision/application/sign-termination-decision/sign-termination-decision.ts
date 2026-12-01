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
import {
    isSignedTerminationDecisionAllowedContentType,
    signedTerminationDecisionMaxSizeBytes,
} from "../../domain/signed-termination-decision-document";
import type { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import type { SignTerminationDecisionInput } from "./sign-termination-decision.validation";

export async function signTerminationDecisionUseCase(
    terminationDecision: TerminationDecision,
    input: SignTerminationDecisionInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const [procedure, attachResult] = await Promise.all([
        getProcedure(terminationDecision.procedureId),
        documentService.validateForAttach({
            documentId: input.signedDocumentId,
            scopeId: terminationDecision.id,
        }),
    ]);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const terminableResult = procedure.ensureTerminable();
    if (!terminableResult.isSuccess) {
        return terminableResult;
    }

    if (!attachResult.isSuccess) {
        return attachResult;
    }

    const signedDocument = attachResult.value;
    if (
        !isSignedTerminationDecisionAllowedContentType(
            signedDocument.contentType,
        )
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileInvalidType,
        });
    }

    if (signedDocument.size > signedTerminationDecisionMaxSizeBytes) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileTooLarge,
        });
    }

    const signResult = terminationDecision.sign({
        signedDocumentId: input.signedDocumentId,
        decisionNumber: input.decisionNumber,
        decisionDate: input.decisionDate,
    });
    if (!signResult.isSuccess) {
        return signResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.signTerminationDecision,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await terminationDecisionRepository.updateIfUnchanged(
                terminationDecision,
            ))
        ) {
            return false;
        }

        await writeLog({
            procedureId: procedure.id,
            decisionId: terminationDecision.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.terminationDecisionCannotBeSigned,
        });
    }

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
