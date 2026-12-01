import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { concessionModificationGrounds } from "@/building-blocks/domain/concession-modification-ground";

export const createConcessionAmendmentNoticeSchema = z.object({
    concessionId: uuIdSchema,
    // Sent only by the dialog the one case with a choice opens; the use case
    // refuses it where the routing has nothing to choose between, and refuses
    // its absence where it does.
    modificationGround: z
        .enum(concessionModificationGrounds, {
            error: str.concessions.errors
                .amendmentModificationGroundNotApplicable,
        })
        .optional(),
});

export type CreateConcessionAmendmentNoticeInput = z.input<
    typeof createConcessionAmendmentNoticeSchema
>;
