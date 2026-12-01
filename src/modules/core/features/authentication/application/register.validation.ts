import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { emailSchema } from "@/building-blocks/application/validation";
import { passwordSchema } from "./password.validation";

export const registerSchema = z.object({
    email: emailSchema(true),
    uniqueIdentificationNumber: z.preprocess(
        (value) => (typeof value === "string" ? value.trim() : ""),
        z.string().regex(/^\d{10}$/, {
            error: str.core.auth.invalidUniqueIdentificationNumber,
        }),
    ),
    password: passwordSchema,
});
