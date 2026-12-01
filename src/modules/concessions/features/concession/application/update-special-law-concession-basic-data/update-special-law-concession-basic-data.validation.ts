import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

// The schema settles the wire shape only; the name's length and the
// coordinates' range are the entity's rules, so the issues an autosave reports
// name the form's own fields.
export const updateSpecialLawConcessionBasicDataSchema = z.object({
    concessionId: uuIdSchema,
    concessionName: z.string(),
    concedentName: z.string(),
    geoLat: z.number().nullable(),
    geoLng: z.number().nullable(),
});

export type UpdateSpecialLawConcessionBasicDataFormInput = z.input<
    typeof updateSpecialLawConcessionBasicDataSchema
>;
export type UpdateSpecialLawConcessionBasicDataInput = z.output<
    typeof updateSpecialLawConcessionBasicDataSchema
>;
