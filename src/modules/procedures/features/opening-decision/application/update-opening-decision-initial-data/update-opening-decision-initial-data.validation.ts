import { z } from "zod";

import {
    maxLengthStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";

export const updateOpeningDecisionInitialDataSchema = z.object({
    openingDecisionId: uuIdSchema,
    announcementType: z
        .enum(
            Object.values(OpeningDecisionAnnouncementType) as [
                string,
                ...string[],
            ],
        )
        .nullable(),
    additionalLegalBasis: maxLengthStringSchema(StringType.Text500).nullable(),
    hasEntryConditions: z.boolean().nullable(),
    entryConditions: z
        .array(
            z.object({
                conditionText: z.string(),
                term: z.string(),
            }),
        )
        .default([]),
    additionalOperativeClauses: z.array(z.string()).default([]),
});

export type UpdateOpeningDecisionInitialDataFormInput = z.input<
    typeof updateOpeningDecisionInitialDataSchema
>;
export type UpdateOpeningDecisionInitialDataInput = z.output<
    typeof updateOpeningDecisionInitialDataSchema
>;
