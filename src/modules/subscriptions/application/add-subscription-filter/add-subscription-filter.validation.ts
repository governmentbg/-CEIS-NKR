import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { subscribeToNewConcessionsSchema } from "../subscribe-to-new-concessions/subscribe-to-new-concessions.validation";
import { subscribeToNewProceduresSchema } from "../subscribe-to-new-procedures/subscribe-to-new-procedures.validation";

export const addSubscriptionFilterSchema = z.discriminatedUnion("type", [
    z.object({
        emailSubscriptionId: uuIdSchema,
        type: z.literal(SubscriptionFilterType.NewProcedures),
        filters: subscribeToNewProceduresSchema.shape.filters,
    }),
    z.object({
        emailSubscriptionId: uuIdSchema,
        type: z.literal(SubscriptionFilterType.NewConcessions),
        filters: subscribeToNewConcessionsSchema.shape.filters,
    }),
]);

export type AddSubscriptionFilterFormInput = z.input<
    typeof addSubscriptionFilterSchema
>;

export type AddSubscriptionFilterValidatedInput = z.output<
    typeof addSubscriptionFilterSchema
>;
