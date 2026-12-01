import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";

// Structural only: the decision's field rules live on
// ProcedureComplaint.addDecision(), so the entity stays the single source of the
// per-field issues the form renders.
export const addProcedureComplaintDecisionSchema = z.object({
    procedureComplaintId: uuIdSchema,
    type: z.enum(ProcedureComplaintDecisionType).nullable(),
    reviewBody: z.enum(ComplaintReviewBody).nullable(),
    decisionNumber: z.string().nullable(),
    decisionDate: z.date().nullable(),
    documentId: z.string().nullable(),
});

export type AddProcedureComplaintDecisionFormInput = z.input<
    typeof addProcedureComplaintDecisionSchema
>;
export type AddProcedureComplaintDecisionInput = z.output<
    typeof addProcedureComplaintDecisionSchema
>;
