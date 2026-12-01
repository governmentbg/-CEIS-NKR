import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const changeNewsArticleVisibilitySchema = z.object({
    id: uuIdSchema,
    isPublic: z.boolean(),
});

export type ChangeNewsArticleVisibilityInput = z.output<
    typeof changeNewsArticleVisibilitySchema
>;
