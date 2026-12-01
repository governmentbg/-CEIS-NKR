import { z } from "zod";
import {
    formStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { contactDetailsCollectionSchema } from "../concedent-contact-details/contact-details.validation";

export const updateConcedentSchema = z.object({
    concedentId: formStringSchema.pipe(uuIdSchema),
    contactDetails: contactDetailsCollectionSchema,
});

export type UpdateConcedentFormInput = z.input<typeof updateConcedentSchema>;
export type UpdateConcedentInput = z.output<typeof updateConcedentSchema>;
