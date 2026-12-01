import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const invalidCancelOrganizationInvitationKeyword =
    str.core.invitations.errors.invitationUnavailable;

export const cancelOrganizationInvitationSchema = z.object({
    invitationId: uuIdSchema,
});
