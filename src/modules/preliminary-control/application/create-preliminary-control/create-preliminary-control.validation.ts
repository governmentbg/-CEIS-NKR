import { z } from "zod";
import { preliminaryControlNameSchema } from "../preliminary-control-name.validation";

export const createPreliminaryControlSchema = z.object({
    name: preliminaryControlNameSchema,
});

export type CreatePreliminaryControlFormInput = z.input<
    typeof createPreliminaryControlSchema
>;
export type CreatePreliminaryControlInput = z.output<
    typeof createPreliminaryControlSchema
>;
