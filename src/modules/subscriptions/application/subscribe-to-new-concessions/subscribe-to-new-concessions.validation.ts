import { z } from "zod";
import { emailSchema } from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";

const optionalTextSchema = z.string().trim().max(StringType.Text250).optional();

const optionalStringArraySchema = z
    .array(z.string().trim().min(1).max(StringType.Text100))
    .max(50)
    .optional();

export const subscribeToNewConcessionsSchema = z.object({
    email: emailSchema(true),
    filters: z.object({
        concessionName: optionalTextSchema,
        concedentName: optionalTextSchema,
        concessionaireName: optionalTextSchema,
        concessionKinds: optionalStringArraySchema,
        subjectTypes: optionalStringArraySchema,
        districtIds: optionalStringArraySchema,
        municipalityIds: optionalStringArraySchema,
        settlementIds: optionalStringArraySchema,
        isAboveEuropeanThreshold: z.boolean().optional(),
        hasRelatedProcedure: z.boolean().optional(),
    }),
});

export type SubscribeToNewConcessionsFormInput = z.input<
    typeof subscribeToNewConcessionsSchema
>;

export type SubscribeToNewConcessionsValidatedInput = z.output<
    typeof subscribeToNewConcessionsSchema
>;
