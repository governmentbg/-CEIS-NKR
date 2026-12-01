import { z } from "zod";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { OrganizationNameMaxLength } from "../../domain/organization";

export const updateOrganizationProfileSchema = z.object({
    name: requiredStringSchema.pipe(
        maxLengthStringSchema(OrganizationNameMaxLength),
    ),
    organizationId: uuIdSchema,
});

export type UpdateOrganizationProfileInput = z.output<
    typeof updateOrganizationProfileSchema
>;
