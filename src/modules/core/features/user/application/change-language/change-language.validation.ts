import { z } from "zod";
import { cultureTypes } from "@/building-blocks/domain/culture-type";

export const changeLanguageSchema = z.object({
    culture: z.enum(cultureTypes),
});

export type ChangeLanguageInput = z.output<typeof changeLanguageSchema>;
