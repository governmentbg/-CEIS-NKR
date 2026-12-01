import {
    maxLengthStringSchema,
    requiredStringSchema,
} from "@/building-blocks/application/validation";
import { ProcedureBatchPreliminaryControlNameMaxLength } from "../domain/procedure-batch-preliminary-control";

export const preliminaryControlNameSchema = requiredStringSchema.pipe(
    maxLengthStringSchema(ProcedureBatchPreliminaryControlNameMaxLength),
);
