"use server";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { revalidateEmployeeManagementPaths } from "../revalidate-employee-management-paths";
import { createOrganizationInvitationUseCase } from "./create-organization-invitation";
import {
    type CreateOrganizationInvitationFormInput,
    createOrganizationInvitationSchema,
} from "./create-organization-invitation.validation";

export async function createOrganizationInvitationAction(
    input: CreateOrganizationInvitationFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: createOrganizationInvitationSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { email, organizationId, roles } = validationResult.value;

    await organizationAuthorizationService.requireCreateInvitations(
        organizationId,
    );

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    const result = await createOrganizationInvitationUseCase({
        email,
        roles,
        organizationId,
        inviterId: currentUser.id,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidateEmployeeManagementPaths(organizationId);

    return success();
}
