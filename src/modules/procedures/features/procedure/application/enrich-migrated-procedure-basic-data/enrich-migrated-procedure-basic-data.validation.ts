import type { z } from "zod";

import { updateDraftBasicDataSchema } from "../update-draft-basic-data/update-draft-basic-data.validation";

export const enrichMigratedProcedureBasicDataSchema =
    updateDraftBasicDataSchema.required();

export type EnrichMigratedProcedureBasicDataFormInput = z.input<
    typeof enrichMigratedProcedureBasicDataSchema
>;
export type EnrichMigratedProcedureBasicDataInput = z.output<
    typeof enrichMigratedProcedureBasicDataSchema
>;
