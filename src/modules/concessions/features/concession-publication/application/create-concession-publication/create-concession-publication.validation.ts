import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { concessionNoticeRegimes } from "@/building-blocks/domain/concession-notice-regime";

export const createConcessionPublicationSchema = z.object({
    concessionId: uuIdSchema,
    // Sent only by the dialog the one case with a choice opens; the use case
    // refuses it where the subject admits one regime alone, and refuses its
    // absence where it admits both.
    regime: z
        .enum(concessionNoticeRegimes, {
            error: str.concessions.errors.awardNoticeRegimeNotApplicable,
        })
        .optional(),
});

export type CreateConcessionPublicationInput = z.input<
    typeof createConcessionPublicationSchema
>;
