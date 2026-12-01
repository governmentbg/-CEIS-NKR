import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    calendarDateSchema,
    maxLengthStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";

// The id alone, so the Server Action can load the record and pick the schema
// of its stored law before validating the rest of the input.
export const updateConcessionTerminationInfoDataTargetSchema = z.object({
    terminationInfoId: uuIdSchema,
});

const dateField = calendarDateSchema.nullable();

function textField(maxLength: number) {
    return maxLengthStringSchema(maxLength).nullable();
}

const commonFields = {
    terminationInfoId: uuIdSchema,
    terminationDate: dateField,
    legalBasis: z
        .enum(ConcessionTerminationLegalBasis, {
            error: str.core.validation.invalid,
        })
        .nullable(),
    otherContractualBasis: textField(StringType.Text4000),
    additionalInformation: textField(StringType.Text4000),
    signatoryName: textField(StringType.Text250),
};

export const updateZpbTerminationInfoDataSchema = z.object({
    ...commonFields,
    depositName: textField(StringType.Text4000),
    depositSections: textField(StringType.Text4000),
    resourceType: textField(StringType.Text500),
    actName: textField(StringType.Text500),
    actNumber: textField(StringType.Text100),
    actDate: dateField,
    stateEnterpriseOtherCondition: textField(StringType.Text4000),
    otherBasis: textField(StringType.Text4000),
    objectAcceptanceDate: dateField,
    handoverProtocolNumber: textField(StringType.Text100),
    handoverProtocolDate: dateField,
});

export const updateZuchkTerminationInfoDataSchema = z.object({
    ...commonFields,
    breachingParty: z
        .enum(ConcessionTerminationBreachingParty, {
            error: str.core.validation.invalid,
        })
        .nullable(),
    otherLegalBasis: textField(StringType.Text4000),
});

export type UpdateZpbTerminationInfoDataFormInput = z.input<
    typeof updateZpbTerminationInfoDataSchema
>;
export type UpdateZuchkTerminationInfoDataFormInput = z.input<
    typeof updateZuchkTerminationInfoDataSchema
>;
export type UpdateConcessionTerminationInfoDataFormInput =
    | UpdateZpbTerminationInfoDataFormInput
    | UpdateZuchkTerminationInfoDataFormInput;

export type UpdateConcessionTerminationInfoDataInput =
    | z.output<typeof updateZpbTerminationInfoDataSchema>
    | z.output<typeof updateZuchkTerminationInfoDataSchema>;
