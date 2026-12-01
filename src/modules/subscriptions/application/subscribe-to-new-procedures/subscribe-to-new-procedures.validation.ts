import { z } from "zod";
import { emailSchema } from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";

const optionalTextSchema = z.string().trim().max(StringType.Text250).optional();

const optionalStringArraySchema = z
    .array(z.string().trim().min(1).max(StringType.Text100))
    .max(50)
    .optional();

export const subscribeToNewProceduresSchema = z.object({
    email: emailSchema(true),
    filters: z.object({
        concessionName: optionalTextSchema,
        concedentName: optionalTextSchema,
        concessionKinds: optionalStringArraySchema,
        procedureTypes: optionalStringArraySchema,
        subjectTypes: optionalStringArraySchema,
        isAboveEuropeanThreshold: z.boolean().optional(),
    }),
});

export type SubscribeToNewProceduresFormInput = z.input<
    typeof subscribeToNewProceduresSchema
>;

export type SubscribeToNewProceduresValidatedInput = z.output<
    typeof subscribeToNewProceduresSchema
>;
