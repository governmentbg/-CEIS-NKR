"use server";

import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { organizationRepository } from "../../infrastructure/organization-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { revalidateEmployeeManagementPaths } from "../revalidate-employee-management-paths";
import { cancelOrganizationInvitationUseCase } from "./cancel-organization-invitation";
import {
    cancelOrganizationInvitationSchema,
    invalidCancelOrganizationInvitationKeyword,
} from "./cancel-organization-invitation.validation";

export async function cancelOrganizationInvitationAction(
    invitationId: string,
): Promise<Result> {
    const validationResult = validateInput({
        schema: cancelOrganizationInvitationSchema,
        input: { invitationId },
        messageKeyword: invalidCancelOrganizationInvitationKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const invitation = await organizationRepository.findInvitationById(
        validationResult.value.invitationId,
    );

    if (!invitation) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: invalidCancelOrganizationInvitationKeyword,
        });
    }

    await organizationAuthorizationService.requireCancelInvitations(
        invitation.organizationId,
    );

    const result = await cancelOrganizationInvitationUseCase(invitation);

    if (!result.isSuccess) {
        return result;
    }

    revalidateEmployeeManagementPaths(invitation.organizationId);

    return success();
}
