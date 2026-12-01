import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const deletePublicContentItemSchema = z.object({
    publicContentItemId: uuIdSchema,
});

export type DeletePublicContentItemFormInput = z.input<
    typeof deletePublicContentItemSchema
>;
export type DeletePublicContentItemInput = z.output<
    typeof deletePublicContentItemSchema
>;
