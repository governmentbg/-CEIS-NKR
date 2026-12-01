import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { organizationStatus } from "@/building-blocks/domain/organization-status";

export const updateOrganizationStatusSchema = z.object({
    organizationId: uuIdSchema,
    status: z.enum(organizationStatus, {
        error: str.core.validation.invalid,
    }),
});

export type UpdateOrganizationStatusFormInput = z.input<
    typeof updateOrganizationStatusSchema
>;
export type UpdateOrganizationStatusInput = z.output<
    typeof updateOrganizationStatusSchema
>;
