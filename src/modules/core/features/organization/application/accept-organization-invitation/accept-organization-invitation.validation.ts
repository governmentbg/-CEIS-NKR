import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const acceptOrganizationInvitationSchema = z.object({
    invitationId: uuIdSchema,
});

export type AcceptOrganizationInvitationInput = z.infer<
    typeof acceptOrganizationInvitationSchema
>;
