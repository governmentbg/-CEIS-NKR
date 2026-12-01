import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { cultureTypes } from "@/building-blocks/domain/culture-type";

export const updateSubscriptionLocaleSchema = z.object({
    emailSubscriptionId: uuIdSchema,
    locale: z.enum(cultureTypes),
});

export type UpdateSubscriptionLocaleFormInput = z.input<
    typeof updateSubscriptionLocaleSchema
>;

export type UpdateSubscriptionLocaleValidatedInput = z.output<
    typeof updateSubscriptionLocaleSchema
>;
