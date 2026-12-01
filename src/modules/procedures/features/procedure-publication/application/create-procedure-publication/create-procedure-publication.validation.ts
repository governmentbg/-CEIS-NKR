import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { procedurePublicationFormKeys } from "../../domain/procedure-publication";

export const createProcedurePublicationSchema = z.object({
    procedureId: uuIdSchema,
    // Sent only by the dialog the one case with a choice opens; the use case
    // refuses it where the routing names one form, and refuses its absence
    // where it names two.
    formKey: z
        .enum(procedurePublicationFormKeys, {
            error: str.procedures.errors.openingNoticeFormNotApplicable,
        })
        .optional(),
});

export type CreateProcedurePublicationInput = z.input<
    typeof createProcedurePublicationSchema
>;
