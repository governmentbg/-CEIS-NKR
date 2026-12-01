import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { preliminaryControlNameSchema } from "../preliminary-control-name.validation";

export const renamePreliminaryControlSchema = z.object({
    controlId: uuIdSchema,
    name: preliminaryControlNameSchema,
});

export type RenamePreliminaryControlFormInput = z.input<
    typeof renamePreliminaryControlSchema
>;
export type RenamePreliminaryControlInput = z.output<
    typeof renamePreliminaryControlSchema
>;
