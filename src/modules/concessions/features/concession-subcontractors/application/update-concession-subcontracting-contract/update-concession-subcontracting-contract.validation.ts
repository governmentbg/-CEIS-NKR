import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    calendarDateSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import {
    ConcessionSubcontractingContractNumberMaxLength,
    ConcessionSubcontractingSubcontractorNameMaxLength,
    ConcessionSubcontractingSubcontractorRegisterMaxLength,
    ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength,
} from "../../domain/concession-subcontracting-contract";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";

const statusValues = Object.values(ConcessionSubcontractingContractStatus) as [
    ConcessionSubcontractingContractStatus,
    ...ConcessionSubcontractingContractStatus[],
];

export const updateConcessionSubcontractingContractSchema = z.object({
    concessionId: uuIdSchema,
    contractId: uuIdSchema,
    status: z.enum(statusValues, { error: str.core.validation.invalid }),
    contractNumber: z
        .string()
        .max(ConcessionSubcontractingContractNumberMaxLength),
    signedDate: calendarDateSchema.nullable(),
    providedToConcedentDate: calendarDateSchema.nullable(),
    effectiveDate: calendarDateSchema.nullable(),
    termInMonths: z
        .number()
        .int({ error: str.core.validation.invalidNumber })
        .nullable(),
    subcontractorName: z
        .string()
        .max(ConcessionSubcontractingSubcontractorNameMaxLength),
    subcontractorCountryCode: z.string().nullable(),
    subcontractorRegister: z
        .string()
        .max(ConcessionSubcontractingSubcontractorRegisterMaxLength)
        .nullable(),
    subcontractorRegistrationNumber: z
        .string()
        .max(ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength)
        .nullable(),
    subcontractorNamedInApplication: z.boolean().nullable(),
    activityIds: z.array(uuIdSchema),
});

export type UpdateConcessionSubcontractingContractFormInput = z.input<
    typeof updateConcessionSubcontractingContractSchema
>;
export type UpdateConcessionSubcontractingContractInput = z.output<
    typeof updateConcessionSubcontractingContractSchema
>;
