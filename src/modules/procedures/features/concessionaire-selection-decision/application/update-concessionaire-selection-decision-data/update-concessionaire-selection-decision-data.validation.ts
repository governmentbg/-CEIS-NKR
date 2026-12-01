import { z } from "zod";

import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    concessionValueMax,
    contractSigningTermDaysMax,
} from "../../domain/concessionaire-selection-decision";
import { ContractSigningSubject } from "../../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";

const textRowsSchema = z
    .array(z.string().trim())
    .transform((values) => values.filter((value) => value !== ""));

function requiredTextRowsSchema(error: Keyword) {
    return textRowsSchema.pipe(z.array(z.string()).min(1, { error }));
}

const groupMemberSchema = z.object({
    name: z.string(),
    registrationData: z.string(),
});

const awardedParticipantSchema = z.object({
    name: z.string(),
    registrationData: z.string(),
    nationality: z.string(),
    isGroup: z.boolean(),
    groupMembers: z.array(groupMemberSchema).default([]),
    groupRepresentative: z.string().nullable(),
});

// The decision id alone, so the Server Action can load the decision and pick
// the schema of its persisted kind before validating the rest of the input.
export const updateConcessionaireSelectionDecisionDataTargetSchema = z.object({
    concessionaireSelectionDecisionId: uuIdSchema,
});

const commonFields = {
    concessionaireSelectionDecisionId: uuIdSchema,
    additionalLegalBasis: maxLengthStringSchema(StringType.Text500).nullable(),
    otherFactualCircumstances: maxLengthStringSchema(
        StringType.Text4000,
    ).nullable(),
    awardedParticipant: awardedParticipantSchema.nullable(),
    technicalFunctionalRequirements: requiredTextRowsSchema(
        str.procedures.errors.technicalFunctionalRequirementsRequired,
    ),
    concessionValue: z
        .number({ error: str.core.validation.invalidNumber })
        .min(0, { error: str.core.validation.minNumber })
        .max(concessionValueMax, { error: str.core.validation.maxNumber })
        .nullable(),
    otherFinancialEconomicRequirements: textRowsSchema.default([]),
    legalRequirements: requiredTextRowsSchema(
        str.procedures.errors.legalRequirementsRequired,
    ),
    contractSigningSubject: z
        .enum(ContractSigningSubject, { error: str.core.validation.invalid })
        .nullable(),
    contractSigningTermDays: z
        .number({ error: str.core.validation.invalidNumber })
        .int({ error: str.core.validation.invalidNumber })
        .min(1, { error: str.core.validation.minNumber })
        .max(contractSigningTermDaysMax, {
            error: str.core.validation.maxNumber,
        })
        .nullable(),
    additionalDispositiveItems: textRowsSchema.default([]),
    motives: requiredStringSchema,
    signatoryName: requiredStringSchema,
};

export const updateFirstRankedSelectionDecisionDataSchema = z.object({
    ...commonFields,
    commissionProtocolNumber: requiredStringSchema,
    commissionProtocolDate: z.date().nullable(),
    commissionAppointmentAct: requiredStringSchema,
});

export const updateSecondRankedSelectionDecisionDataSchema = z.object({
    ...commonFields,
    secondRankAwardReason: z
        .enum(SecondRankAwardReason, { error: str.core.validation.invalid })
        .nullable(),
    improvementConditionRequired: z.boolean().nullable(),
    improvementConditions: maxLengthStringSchema(
        StringType.Text4000,
    ).nullable(),
});

export type UpdateFirstRankedSelectionDecisionDataFormInput = z.input<
    typeof updateFirstRankedSelectionDecisionDataSchema
>;
export type UpdateSecondRankedSelectionDecisionDataFormInput = z.input<
    typeof updateSecondRankedSelectionDecisionDataSchema
>;
export type UpdateConcessionaireSelectionDecisionDataFormInput =
    | UpdateFirstRankedSelectionDecisionDataFormInput
    | UpdateSecondRankedSelectionDecisionDataFormInput;

export type UpdateFirstRankedSelectionDecisionDataInput = z.output<
    typeof updateFirstRankedSelectionDecisionDataSchema
>;
export type UpdateSecondRankedSelectionDecisionDataInput = z.output<
    typeof updateSecondRankedSelectionDecisionDataSchema
>;
export type UpdateConcessionaireSelectionDecisionDataInput =
    | UpdateFirstRankedSelectionDecisionDataInput
    | UpdateSecondRankedSelectionDecisionDataInput;
