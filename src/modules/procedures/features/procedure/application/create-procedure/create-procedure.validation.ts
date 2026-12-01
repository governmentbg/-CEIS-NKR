import { z } from "zod";

import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";

// Joint-ness is derived from the presence of the other concedents' ids end to
// end — schema, use case, entity, database — so there is no second field that
// could contradict it. The single/joint radio never leaves the browser.
export const createProcedureSchema = z.object({
    // The wire schema settles the shape only; the exact bound — 400 chars above
    // the EU threshold (TED's eForms BT-21 limit), 1000 below it — is the
    // entity's, since only `Procedure.create` knows which applies.
    concessionName: requiredStringSchema.pipe(
        maxLengthStringSchema(StringType.Text1000),
    ),
    isAboveEuropeanThreshold: z.boolean(),
    jointConcedentOrganizationIds: z.array(uuIdSchema),
});

export type CreateProcedureFormInput = z.input<typeof createProcedureSchema>;
export type CreateProcedureInput = z.output<typeof createProcedureSchema>;
