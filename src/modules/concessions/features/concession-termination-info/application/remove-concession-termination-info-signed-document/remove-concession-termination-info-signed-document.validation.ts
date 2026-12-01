import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const removeConcessionTerminationInfoSignedDocumentSchema = z.object({
    terminationInfoId: uuIdSchema,
});

export type RemoveConcessionTerminationInfoSignedDocumentInput = z.input<
    typeof removeConcessionTerminationInfoSignedDocumentSchema
>;
