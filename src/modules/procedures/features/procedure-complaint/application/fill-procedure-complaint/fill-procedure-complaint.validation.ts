import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { ComplainantType } from "../../domain/complainant-type";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";

// Structural only: every field rule of sections I-III lives on
// ProcedureComplaint.fill(), so the entity is the single source of the per-field
// issues the form renders. This schema only guarantees the shapes the entity
// expects.
export const fillProcedureComplaintSchema = z.object({
    procedureComplaintId: uuIdSchema,
    complainantType: z.enum(ComplainantType).nullable(),
    complainantName: z.string().nullable(),
    complainantRepresentative: z.string().nullable(),
    isParticipant: z.boolean().nullable(),
    complaintRegNumber: z.string().nullable(),
    complaintSubmitDate: z.date().nullable(),
    complaintReceiptDate: z.date().nullable(),
    reviewBody: z.enum(ComplaintReviewBody).nullable(),
    complaintSubject: z.array(z.enum(ComplaintSubject)).default([]),
    complaintDocumentId: z.string().nullable(),
    additionalDocumentIds: z.array(z.string()).default([]),
});

export type FillProcedureComplaintFormInput = z.input<
    typeof fillProcedureComplaintSchema
>;
export type FillProcedureComplaintInput = z.output<
    typeof fillProcedureComplaintSchema
>;
