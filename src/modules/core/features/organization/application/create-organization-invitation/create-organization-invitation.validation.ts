import { z } from "zod";

import {
    emailSchema,
    rolesSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const createOrganizationInvitationSchema = z.object({
    email: emailSchema(true),
    organizationId: uuIdSchema,
    roles: rolesSchema,
});

export type CreateOrganizationInvitationFormInput = z.input<
    typeof createOrganizationInvitationSchema
>;

export type CreateOrganizationInvitationInput = z.output<
    typeof createOrganizationInvitationSchema
>;
