import { z } from "zod";
import { emailSchema } from "@/building-blocks/application/validation";
import { passwordSchema } from "./password.validation";

export const loginSchema = z.object({
    email: emailSchema(true),
    password: passwordSchema,
});
