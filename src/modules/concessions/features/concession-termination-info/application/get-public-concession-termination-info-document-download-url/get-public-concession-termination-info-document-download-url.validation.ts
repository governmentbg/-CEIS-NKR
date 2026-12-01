import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const getPublicConcessionTerminationInfoDocumentDownloadUrlSchema =
    z.object({
        terminationInfoId: uuIdSchema,
    });

export type GetPublicConcessionTerminationInfoDocumentDownloadUrlInput =
    z.output<
        typeof getPublicConcessionTerminationInfoDocumentDownloadUrlSchema
    >;
