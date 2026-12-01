import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { ConcessionSubcontractingConditionsMaxLength } from "../../domain/concession-subcontracting";
import { ConcessionSubcontractingActivityValueMaxLength } from "../../domain/concession-subcontracting-activity";

function listEntrySchema(maxLength: number) {
    return z.object({
        id: uuIdSchema.nullable(),
        value: z.string().max(maxLength),
    });
}

export const updateConcessionSubcontractingInfoSchema = z.object({
    concessionId: uuIdSchema,
    conditionsOnSubcontracting: z
        .string()
        .max(ConcessionSubcontractingConditionsMaxLength)
        .nullable(),
    participantDeclaredSubcontractorsInApplication: z.boolean().nullable(),
    applicationSpecifiesNamedSubcontractors: z.boolean().nullable(),
    subcontractedSharePercentage: z.number().nullable(),
    activities: z.array(
        listEntrySchema(ConcessionSubcontractingActivityValueMaxLength),
    ),
});

export type UpdateConcessionSubcontractingInfoFormInput = z.input<
    typeof updateConcessionSubcontractingInfoSchema
>;
export type UpdateConcessionSubcontractingInfoInput = z.output<
    typeof updateConcessionSubcontractingInfoSchema
>;
