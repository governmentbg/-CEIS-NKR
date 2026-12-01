import type { z } from "zod";

import { fillProcedureComplaintSchema } from "../fill-procedure-complaint/fill-procedure-complaint.validation";

// Publishing submits the whole form, so it validates exactly what a save does.
export const publishProcedureComplaintSchema = fillProcedureComplaintSchema;

export type PublishProcedureComplaintFormInput = z.input<
    typeof publishProcedureComplaintSchema
>;
export type PublishProcedureComplaintInput = z.output<
    typeof publishProcedureComplaintSchema
>;
