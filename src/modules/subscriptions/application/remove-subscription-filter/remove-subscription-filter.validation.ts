import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const removeSubscriptionFilterSchema = z.object({
    emailSubscriptionId: uuIdSchema,
    filterId: uuIdSchema,
});

export type RemoveSubscriptionFilterFormInput = z.input<
    typeof removeSubscriptionFilterSchema
>;

export type RemoveSubscriptionFilterValidatedInput = z.output<
    typeof removeSubscriptionFilterSchema
>;
