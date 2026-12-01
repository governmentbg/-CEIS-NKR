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
import type { OpeningDecision } from "../../domain/opening-decision";
import {
    isSignedDecisionAllowedContentType,
    signedDecisionMaxSizeBytes,
} from "../../domain/signed-decision-document";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import type { SignOpeningDecisionInput } from "./sign-opening-decision.validation";

export async function signOpeningDecisionUseCase(
    openingDecision: OpeningDecision,
    input: SignOpeningDecisionInput,
): Promise<Result<{ concedentOrganizationId: string; procedureId: string }>> {
    const [procedure, attachResult] = await Promise.all([
        getProcedure(openingDecision.procedureId),
        documentService.validateForAttach({
            documentId: input.signedDocumentId,
            scopeId: openingDecision.id,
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
    if (!isSignedDecisionAllowedContentType(signedDocument.contentType)) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileInvalidType,
        });
    }

    if (signedDocument.size > signedDecisionMaxSizeBytes) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.signedDecisionFileTooLarge,
        });
    }

    const signResult = openingDecision.sign({
        signedDocumentId: input.signedDocumentId,
        decisionNumber: input.decisionNumber,
        decisionDate: input.decisionDate,
    });
    if (!signResult.isSuccess) {
        return signResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.signOpeningDecision,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await openingDecisionRepository.updateIfUnchanged(
                openingDecision,
            ))
        ) {
            return false;
        }

        await writeLog({
            procedureId: procedure.id,
            decisionId: openingDecision.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.openingDecisionCannotBeSigned,
        });
    }

    return success({
        concedentOrganizationId: procedure.concedentOrganizationId,
        procedureId: procedure.id,
    });
}
