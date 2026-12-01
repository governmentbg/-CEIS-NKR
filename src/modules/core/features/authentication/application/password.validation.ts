import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { formStringSchema } from "@/building-blocks/application/validation";

export const passwordMinLength = 8;

export const passwordSchema = formStringSchema.pipe(
    z.string().min(passwordMinLength, {
        error: `${str.core.validation.minLength}|min:${passwordMinLength}`,
    }),
);
