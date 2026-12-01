import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const deleteConcessionAwardNoticeSchema = z.object({
    concessionId: uuIdSchema,
});

export type DeleteConcessionAwardNoticeInput = z.input<
    typeof deleteConcessionAwardNoticeSchema
>;
