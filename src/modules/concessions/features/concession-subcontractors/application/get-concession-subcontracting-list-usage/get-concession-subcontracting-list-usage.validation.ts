import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getConcessionSubcontractingListUsageSchema = z.object({
    concessionId: uuIdSchema,
    activityIds: z.array(uuIdSchema),
});

export type GetConcessionSubcontractingListUsageFormInput = z.input<
    typeof getConcessionSubcontractingListUsageSchema
>;
export type GetConcessionSubcontractingListUsageInput = z.output<
    typeof getConcessionSubcontractingListUsageSchema
>;
