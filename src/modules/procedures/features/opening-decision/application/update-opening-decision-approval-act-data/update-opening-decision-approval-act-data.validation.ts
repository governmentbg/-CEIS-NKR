import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const updateOpeningDecisionApprovalActDataSchema = z.object({
    openingDecisionId: uuIdSchema,
    approvalActAuthority: requiredStringSchema,
    approvalActNumber: requiredStringSchema,
    approvalActDate: z
        .date({ error: str.core.validation.required })
        .nullable()
        .refine(
            (value): value is Date =>
                value !== null && !Number.isNaN(value.getTime()),
            { error: str.core.validation.required },
        ),
    signatoryName: requiredStringSchema,
});

export type UpdateOpeningDecisionApprovalActDataFormInput = z.input<
    typeof updateOpeningDecisionApprovalActDataSchema
>;
export type UpdateOpeningDecisionApprovalActDataInput = z.output<
    typeof updateOpeningDecisionApprovalActDataSchema
>;
