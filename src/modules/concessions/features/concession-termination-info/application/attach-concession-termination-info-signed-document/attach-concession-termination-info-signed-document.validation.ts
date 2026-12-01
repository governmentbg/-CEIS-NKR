import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const attachConcessionTerminationInfoSignedDocumentSchema = z.object({
    terminationInfoId: uuIdSchema,
    signedDocumentId: uuIdSchema,
});

export type AttachConcessionTerminationInfoSignedDocumentInput = z.input<
    typeof attachConcessionTerminationInfoSignedDocumentSchema
>;
