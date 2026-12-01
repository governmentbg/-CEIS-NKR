import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { emailSchema } from "@/building-blocks/application/validation";

const confirmationCodeSchema = z
    .string()
    .trim()
    .regex(/^\d{8}$/, {
        error: str.subscriptions.errors.invalidConfirmationCode,
    });

export const confirmSubscriptionSchema = z.object({
    email: emailSchema(true),
    code: confirmationCodeSchema,
});

export type ConfirmSubscriptionFormInput = z.input<
    typeof confirmSubscriptionSchema
>;

export type ConfirmSubscriptionValidatedInput = z.output<
    typeof confirmSubscriptionSchema
>;
