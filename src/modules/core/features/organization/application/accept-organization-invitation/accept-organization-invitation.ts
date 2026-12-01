import "server-only";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import { str } from "@/building-blocks/application/localization";
import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    authorizationService,
    organizationService,
} from "@/building-blocks/infrastructure/authorization";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationRepository } from "../../infrastructure/organization-repository";
import {
    getWorkspacePathForOrganizationType,
    type OrganizationWorkspacePath,
} from "../../routing/organization-workspace-routing";
import type { AcceptOrganizationInvitationInput } from "./accept-organization-invitation.validation";

export type AcceptedOrganizationInvitation = {
    readonly workspacePath: OrganizationWorkspacePath;
};

export async function acceptOrganizationInvitationUseCase({
    invitationId,
    requestHeaders,
}: AcceptOrganizationInvitationInput & {
    readonly requestHeaders?: Headers;
}): Promise<Result<AcceptedOrganizationInvitation>> {
    const [currentUser, ipAddress, invitation] = await Promise.all([
        authorizationService.getRequiredCurrentUserContext(requestHeaders),
        getRequestIpAddress(),
        organizationRepository.findInvitationById(invitationId),
    ]);

    if (!invitation) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.invitations.errors.invitationUnavailable,
        });
    }

    const acceptResult = invitation.accept();

    if (!acceptResult.isSuccess) {
        return acceptResult;
    }

    const [organizationType] = await Promise.all([
        organizationReadOnlyRepository.findOrganizationTypeById(
            invitation.organizationId,
        ),
        authorizationService.requireNotBlockedOrganization(
            invitation.organizationId,
        ),
    ]);

    if (!organizationType) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.invitations.errors.organizationUnavailable,
        });
    }

    if (!featureFlags.canParticipateInMultipleOrganizations) {
        const alreadyEmployee =
            await organizationReadOnlyRepository.isUserAlreadyEmployee(
                currentUser.id,
            );
        if (alreadyEmployee) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.core.invitations.errors.alreadyInOrganization,
            });
        }
    }

    const acceptedResult = await executeInTransactionForResult(async () => {
        const accepted =
            await organizationRepository.updatePendingInvitation(invitation);

        if (!accepted) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.invitation.notAcceptable,
            });
        }

        const memberResult = await organizationService.addOrganizationMember({
            organizationId: invitation.organizationId,
            requestHeaders,
            role: acceptResult.value.role,
            userId: currentUser.id,
        });

        if (!memberResult.isSuccess) {
            return memberResult;
        }

        // The actor is already resolved from the request headers above,
        // which the log's own session lookup cannot see; opening it
        // explicitly also keeps a second session read out of the
        // transaction.
        await applicationLogActorContext.runWithActor(
            { userId: currentUser.id, ipAddress },
            () =>
                logCurrentUserOperation({
                    moduleType: applicationLogModuleType.organization,
                    operationType:
                        applicationLogOperationType.acceptOrganizationInvitation,
                    context: {
                        organizationId: invitation.organizationId,
                        invitationId: invitation.id,
                    },
                }),
        );

        return success();
    });

    if (!acceptedResult.isSuccess) {
        return acceptedResult;
    }

    // Selecting the active organization rewrites the session cookie, which no
    // rollback can undo, so it stays outside the transaction that commits the
    // membership.
    const activeOrganizationResult =
        await organizationService.setActiveOrganization({
            organizationId: invitation.organizationId,
            requestHeaders,
        });

    if (!activeOrganizationResult.isSuccess) {
        return activeOrganizationResult;
    }

    return success({
        workspacePath: getWorkspacePathForOrganizationType(
            organizationType,
            invitation.organizationId,
        ),
    });
}
