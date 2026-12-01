"use server";

import { headers } from "next/headers";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    type AcceptedOrganizationInvitation,
    acceptOrganizationInvitationUseCase,
} from "./accept-organization-invitation";
import { acceptOrganizationInvitationSchema } from "./accept-organization-invitation.validation";

export async function acceptOrganizationInvitationAction(
    invitationId: string,
): Promise<Result<AcceptedOrganizationInvitation>> {
    const validationResult = validateInput({
        schema: acceptOrganizationInvitationSchema,
        input: {
            invitationId,
        },
        messageKeyword: str.core.invitations.errors.invalidInvitation,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await acceptOrganizationInvitationUseCase({
        invitationId: validationResult.value.invitationId,
        requestHeaders: await headers(),
    });
}
