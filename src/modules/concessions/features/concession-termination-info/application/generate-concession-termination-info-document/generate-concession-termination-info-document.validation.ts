import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const generateConcessionTerminationInfoDocumentSchema = z.object({
    terminationInfoId: uuIdSchema,
});

export type GenerateConcessionTerminationInfoDocumentInput = z.input<
    typeof generateConcessionTerminationInfoDocumentSchema
>;
