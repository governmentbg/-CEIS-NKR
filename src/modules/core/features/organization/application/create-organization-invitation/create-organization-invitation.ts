import "server-only";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import type { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { roleNamesByOrganizationType } from "@/building-blocks/infrastructure/authorization";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import { Invitation } from "../../domain/invitation";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationRepository } from "../../infrastructure/organization-repository";
import type { CreateOrganizationInvitationInput } from "./create-organization-invitation.validation";

type CreateOrganizationInvitationUseCaseInput =
    CreateOrganizationInvitationInput & {
        readonly organizationId: string;
        readonly inviterId: string;
    };

export async function createOrganizationInvitationUseCase({
    email,
    roles,
    organizationId,
    inviterId,
}: CreateOrganizationInvitationUseCaseInput): Promise<Result> {
    const organizationType =
        await organizationReadOnlyRepository.findOrganizationTypeById(
            organizationId,
        );

    if (!organizationType) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.invitations.errors.organizationUnavailable,
        });
    }

    if (hasRoleInvalidForOrganizationType(roles, organizationType)) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.validation.invalid,
            issues: [
                {
                    path: ["roles"],
                    messageKeyword: str.core.validation.invalid,
                },
            ],
        });
    }

    if (!featureFlags.canParticipateInMultipleOrganizations) {
        const alreadyEmployee =
            await organizationReadOnlyRepository.isEmailAlreadyEmployee(email);

        if (alreadyEmployee) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: ["email"],
                        messageKeyword:
                            str.core.organizationProfile.inviteDialog
                                .emailAlreadyInOrganization,
                    },
                ],
            });
        }
    }

    const alreadyInvited =
        await organizationReadOnlyRepository.hasValidInvitation(
            email.toLowerCase(),
            organizationId,
        );

    if (alreadyInvited) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.validation.invalid,
            issues: [
                {
                    path: ["email"],
                    messageKeyword:
                        str.core.organizationProfile.inviteDialog
                            .emailAlreadyInvited,
                },
            ],
        });
    }

    const invitationResult = Invitation.create({
        email,
        inviterId,
        organizationId,
        role: roles.join(","),
    });

    if (!invitationResult.isSuccess) {
        return invitationResult;
    }

    const { invitation, domainEvents } = invitationResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.organization,
        operationType: applicationLogOperationType.createOrganizationInvitation,
    });

    await executeInTransaction(async () => {
        await organizationRepository.createInvitation(invitation);
        await queuedDomainEventDispatcher.dispatchMany(domainEvents);

        await writeLog({ organizationId, invitationId: invitation.id });
    });

    return success();
}

function hasRoleInvalidForOrganizationType(
    roles: readonly string[],
    organizationType: OrganizationType,
): boolean {
    const validRoleNames: readonly string[] = Object.values(
        roleNamesByOrganizationType[organizationType],
    );

    return roles.some((role) => !validRoleNames.includes(role));
}
