import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getSignedConcessionTerminationInfoDownloadUrlSchema = z.object({
    terminationInfoId: uuIdSchema,
});

export type GetSignedConcessionTerminationInfoDownloadUrlInput = z.input<
    typeof getSignedConcessionTerminationInfoDownloadUrlSchema
>;
