import { z } from "zod";
import {
    emailSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const subscribeToConcessionChangesSchema = z.object({
    email: emailSchema(true),
    concessionId: uuIdSchema,
});

export type SubscribeToConcessionChangesFormInput = z.input<
    typeof subscribeToConcessionChangesSchema
>;

export type SubscribeToConcessionChangesValidatedInput = z.output<
    typeof subscribeToConcessionChangesSchema
>;
