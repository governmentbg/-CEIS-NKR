import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const deletePreliminaryControlSchema = z.object({
    controlId: uuIdSchema,
});

export type DeletePreliminaryControlFormInput = z.input<
    typeof deletePreliminaryControlSchema
>;
export type DeletePreliminaryControlInput = z.output<
    typeof deletePreliminaryControlSchema
>;
