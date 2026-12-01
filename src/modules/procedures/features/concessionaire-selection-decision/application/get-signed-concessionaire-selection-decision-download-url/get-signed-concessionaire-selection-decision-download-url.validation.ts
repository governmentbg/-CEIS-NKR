import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getSignedConcessionaireSelectionDecisionDownloadUrlSchema =
    z.object({
        concessionaireSelectionDecisionId: uuIdSchema,
    });

export type GetSignedConcessionaireSelectionDecisionDownloadUrlFormInput =
    z.input<typeof getSignedConcessionaireSelectionDecisionDownloadUrlSchema>;
export type GetSignedConcessionaireSelectionDecisionDownloadUrlInput = z.output<
    typeof getSignedConcessionaireSelectionDecisionDownloadUrlSchema
>;
