import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const updateTerminationDecisionApprovalActDataSchema = z.object({
    terminationDecisionId: uuIdSchema,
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

export type UpdateTerminationDecisionApprovalActDataFormInput = z.input<
    typeof updateTerminationDecisionApprovalActDataSchema
>;
export type UpdateTerminationDecisionApprovalActDataInput = z.output<
    typeof updateTerminationDecisionApprovalActDataSchema
>;
