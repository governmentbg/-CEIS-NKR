import { z } from "zod";
import {
    emailSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const subscribeToProcedureChangesSchema = z.object({
    email: emailSchema(true),
    procedureId: uuIdSchema,
});

export type SubscribeToProcedureChangesFormInput = z.input<
    typeof subscribeToProcedureChangesSchema
>;

export type SubscribeToProcedureChangesValidatedInput = z.output<
    typeof subscribeToProcedureChangesSchema
>;
