import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import { NewProcedureOpeningNoticeType } from "../../domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";

const maxRepeatableRows = 100;
const maxRepeatableRowsError = `${str.core.validation.maxLength}|max:${maxRepeatableRows}`;

const changeRowSchema = z.object({
    oldText: maxLengthStringSchema(StringType.Text4000),
    newText: maxLengthStringSchema(StringType.Text4000),
});

export const updateTerminationDecisionInitialDataSchema = z.object({
    terminationDecisionId: uuIdSchema,
    terminationDecisionType: z.enum(TerminationDecisionType).nullable(),
    terminationLegalBasis: z.enum(TerminationLegalBasis).nullable(),
    additionalLegalBasis: maxLengthStringSchema(StringType.Text500).nullable(),
    factualCircumstances: maxLengthStringSchema(StringType.Text4000).nullable(),
    motives: maxLengthStringSchema(StringType.Text4000).nullable(),
    additionalDispositiveItems: z
        .array(maxLengthStringSchema(StringType.Text4000))
        .max(maxRepeatableRows, { error: maxRepeatableRowsError })
        .default([]),
    newProcedureConcessionName: maxLengthStringSchema(
        StringType.Text1000,
    ).nullable(),
    newProcedureOpeningNoticeType: z
        .enum(NewProcedureOpeningNoticeType)
        .nullable(),
    hasContractEntryConditions: z.boolean().nullable(),
    contractEntryConditions: z
        .array(
            z.object({
                condition: maxLengthStringSchema(StringType.Text4000),
                term: maxLengthStringSchema(StringType.Text4000),
            }),
        )
        .max(maxRepeatableRows, { error: maxRepeatableRowsError })
        .default([]),
    repeatProcedureConditionType: z
        .enum(RepeatProcedureConditionType)
        .nullable(),
    openingNoticeChanges: z
        .array(
            changeRowSchema.extend({
                noticeSectionReference: maxLengthStringSchema(
                    StringType.Text4000,
                ),
            }),
        )
        .max(maxRepeatableRows, { error: maxRepeatableRowsError })
        .default([]),
    documentationChanges: z
        .array(
            changeRowSchema.extend({
                documentSectionReference: maxLengthStringSchema(
                    StringType.Text4000,
                ),
            }),
        )
        .max(maxRepeatableRows, { error: maxRepeatableRowsError })
        .default([]),
});

export type UpdateTerminationDecisionInitialDataFormInput = z.input<
    typeof updateTerminationDecisionInitialDataSchema
>;
export type UpdateTerminationDecisionInitialDataInput = z.output<
    typeof updateTerminationDecisionInitialDataSchema
>;
