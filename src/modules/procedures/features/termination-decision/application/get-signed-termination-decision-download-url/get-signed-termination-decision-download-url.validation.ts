import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getSignedTerminationDecisionDownloadUrlSchema = z.object({
    terminationDecisionId: uuIdSchema,
});

export type GetSignedTerminationDecisionDownloadUrlFormInput = z.input<
    typeof getSignedTerminationDecisionDownloadUrlSchema
>;
