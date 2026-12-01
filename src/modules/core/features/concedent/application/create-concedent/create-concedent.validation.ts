import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    emailSchema,
    maxLengthStringSchema,
    requiredStringSchema,
} from "@/building-blocks/application/validation";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcedentNameMaxLength } from "../../domain/concedent";

export const createConcedentSchema = z.object({
    concedentName: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcedentNameMaxLength),
    ),
    concedentType: z.preprocess(
        (value) => (typeof value === "string" ? value : ""),
        z.enum(ConcedentType, {
            error: str.core.validation.invalid,
        }),
    ),
    invitationEmail: emailSchema(true),
    organizationName: requiredStringSchema.pipe(
        maxLengthStringSchema(ConcedentNameMaxLength),
    ),
});

export type CreateConcedentFormInput = z.input<typeof createConcedentSchema>;
export type CreateConcedentInput = z.output<typeof createConcedentSchema>;
