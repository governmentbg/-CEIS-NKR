import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getConcessionTerminationInfoDocumentDownloadUrlSchema = z.object({
    terminationInfoDocumentId: uuIdSchema,
});

export type GetConcessionTerminationInfoDocumentDownloadUrlInput = z.input<
    typeof getConcessionTerminationInfoDocumentDownloadUrlSchema
>;
