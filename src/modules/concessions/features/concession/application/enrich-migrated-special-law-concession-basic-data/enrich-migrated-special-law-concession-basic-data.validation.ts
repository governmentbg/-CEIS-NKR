import type { z } from "zod";

import { updateSpecialLawConcessionBasicDataSchema } from "../update-special-law-concession-basic-data/update-special-law-concession-basic-data.validation";

export const enrichMigratedSpecialLawConcessionBasicDataSchema =
    updateSpecialLawConcessionBasicDataSchema;

export type EnrichMigratedSpecialLawConcessionBasicDataFormInput = z.input<
    typeof enrichMigratedSpecialLawConcessionBasicDataSchema
>;
export type EnrichMigratedSpecialLawConcessionBasicDataInput = z.output<
    typeof enrichMigratedSpecialLawConcessionBasicDataSchema
>;
