import { z } from "zod";
import {
    formStringSchema,
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { ConcedentNameMaxLength } from "../../domain/concedent";
import { contactDetailsCollectionSchema } from "../concedent-contact-details/contact-details.validation";

export const updateConcedentAsAdminSchema = z.object({
    concedentId: formStringSchema.pipe(uuIdSchema),
    organizationName: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcedentNameMaxLength),
    ),
    concedentName: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcedentNameMaxLength),
    ),
    contactDetails: contactDetailsCollectionSchema,
});

export type UpdateConcedentAsAdminFormInput = z.input<
    typeof updateConcedentAsAdminSchema
>;
export type UpdateConcedentAsAdminInput = z.output<
    typeof updateConcedentAsAdminSchema
>;
