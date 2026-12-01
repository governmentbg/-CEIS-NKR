import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";

export const generateTerminationDecisionDocumentSchema = z.object({
    terminationDecisionId: uuIdSchema,
    type: z.enum(TerminationDecisionDocumentType),
});

export type GenerateTerminationDecisionDocumentFormInput = z.input<
    typeof generateTerminationDecisionDocumentSchema
>;
