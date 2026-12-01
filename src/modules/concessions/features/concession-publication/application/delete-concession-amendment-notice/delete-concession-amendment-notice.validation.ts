import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionAmendmentNoticeSchema = z.object({
    concessionId: uuIdSchema,
});

export type DeleteConcessionAmendmentNoticeInput = z.input<
    typeof deleteConcessionAmendmentNoticeSchema
>;
