import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getConcessionaireSelectionDecisionDocumentDownloadUrlSchema =
    z.object({
        concessionaireSelectionDecisionDocumentId: uuIdSchema,
    });

export type GetConcessionaireSelectionDecisionDocumentDownloadUrlFormInput =
    z.input<typeof getConcessionaireSelectionDecisionDocumentDownloadUrlSchema>;
export type GetConcessionaireSelectionDecisionDocumentDownloadUrlInput =
    z.output<
        typeof getConcessionaireSelectionDecisionDocumentDownloadUrlSchema
    >;
