import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Invitation } from "../../domain/invitation";
import { organizationRepository } from "../../infrastructure/organization-repository";

export async function cancelOrganizationInvitationUseCase(
    invitation: Invitation,
): Promise<Result> {
    const cancelResult = invitation.cancel();

    if (!cancelResult.isSuccess) {
        return cancelResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.organization,
        operationType: applicationLogOperationType.cancelOrganizationInvitation,
    });

    const wasCanceled = await executeInTransaction(async () => {
        const canceled =
            await organizationRepository.updatePendingInvitation(invitation);

        if (!canceled) {
            return false;
        }

        await writeLog({
            organizationId: invitation.organizationId,
            invitationId: invitation.id,
        });

        return true;
    });

    if (!wasCanceled) {
        return failure({
            kind: failureKind.state,
            messageKeyword: keywords.invitation.notCancellable,
        });
    }

    return success();
}
