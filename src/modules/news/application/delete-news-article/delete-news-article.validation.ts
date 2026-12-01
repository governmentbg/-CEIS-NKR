import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteNewsArticleSchema = z.object({
    id: uuIdSchema,
});

export type DeleteNewsArticleFormInput = z.input<
    typeof deleteNewsArticleSchema
>;
export type DeleteNewsArticleInput = z.output<typeof deleteNewsArticleSchema>;
