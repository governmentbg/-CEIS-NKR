import type { z } from "zod";

import { updateConcessionBasicDataSchema } from "../update-concession-basic-data/update-concession-basic-data.validation";

export const enrichMigratedConcessionBasicDataSchema =
    updateConcessionBasicDataSchema;

export type EnrichMigratedConcessionBasicDataFormInput = z.input<
    typeof enrichMigratedConcessionBasicDataSchema
>;
export type EnrichMigratedConcessionBasicDataInput = z.output<
    typeof enrichMigratedConcessionBasicDataSchema
>;
