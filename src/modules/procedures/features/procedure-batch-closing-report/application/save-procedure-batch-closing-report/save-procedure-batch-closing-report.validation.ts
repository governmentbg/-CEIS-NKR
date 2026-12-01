import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    calendarDateSchema,
    maxLengthStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import {
    AppealActType,
    CpcAppealResult,
    CpcAppealStatus,
    SacAppealResult,
} from "../../domain/closing-report-appeal";
import {
    ClosingReportParticipationForm,
    ClosingReportPreliminaryExecution,
} from "../../domain/closing-report-options";
import {
    closingReportAdditionalInformationMaxLength,
    closingReportLongTextMaxLength,
    closingReportMaxCount,
    closingReportMaxMonths,
    closingReportMaxRows,
    closingReportShortTextMaxLength,
} from "../../domain/procedure-batch-closing-report";

const invalid = { error: str.core.validation.invalid };

function optionalText(max: number) {
    return z
        .string()
        .trim()
        .pipe(maxLengthStringSchema(max))
        .transform((value) => (value === "" ? null : value))
        .nullable();
}

function textRows(max: number) {
    return z
        .array(z.string().trim().pipe(maxLengthStringSchema(max)))
        .max(closingReportMaxRows, { error: str.core.validation.maxCount });
}

function optionalInteger(min: number, max: number) {
    return z
        .number({ error: str.core.validation.invalidNumber })
        .int({ error: str.core.validation.invalidNumber })
        .min(min, { error: str.core.validation.minNumber })
        .max(max, { error: str.core.validation.maxNumber })
        .nullable();
}

const countSchema = optionalInteger(0, closingReportMaxCount);
const monthsSchema = optionalInteger(1, closingReportMaxMonths);
const shortTextSchema = optionalText(closingReportShortTextMaxLength);
const optionalDateSchema = calendarDateSchema.nullable();

const appealSchema = z
    .object({
        cpcStatus: z.enum(CpcAppealStatus, invalid).nullable(),
        cpcCaseNumber: shortTextSchema,
        cpcActType: z.enum(AppealActType, invalid).nullable(),
        cpcActNumber: shortTextSchema,
        cpcActDate: optionalDateSchema,
        cpcResult: z.enum(CpcAppealResult, invalid).nullable(),
        sacAppealed: z.boolean().nullable(),
        sacCaseNumber: shortTextSchema,
        sacActType: z.enum(AppealActType, invalid).nullable(),
        sacActNumber: shortTextSchema,
        sacActDate: optionalDateSchema,
        sacResult: z.enum(SacAppealResult, invalid).nullable(),
    })
    .nullable();

const preliminaryExecutionSchema = z
    .enum(ClosingReportPreliminaryExecution, invalid)
    .nullable();

const participationFormSchema = z
    .enum(ClosingReportParticipationForm, invalid)
    .nullable();

// A draft save checks only the shape of each answer; which answers the report
// must have is decided when the file closes.
export const closingReportAnswersSchema = z.object({
    applicationsAndOffersDeadline: optionalDateSchema,
    applicationsDeadline: optionalDateSchema,
    preliminaryOffersDeadline: optionalDateSchema,
    applicationsAndPreliminaryOffersDeadline: optionalDateSchema,
    finalOffersDeadline: optionalDateSchema,
    otherProcedureDeadlines: optionalText(closingReportLongTextMaxLength),
    concessionPaymentCriterion: z.boolean().nullable(),
    concessionDurationCriterion: z.boolean().nullable(),
    otherAwardCriteria: textRows(closingReportLongTextMaxLength),
    applicationsAndOffersCount: countSchema,
    smeParticipantsCount: countSchema,
    excludedArt99Count: countSchema,
    notEvaluatedArt102Count: countSchema,
    applicantsCount: countSchema,
    excludedArt106Count: countSchema,
    preliminaryOffersCount: countSchema,
    excludedArt109Count: countSchema,
    applicationsAndPreliminaryOffersCount: countSchema,
    excludedArt112Count: countSchema,
    finalOffersCount: countSchema,
    excludedParticipantsCount: countSchema,
    rankedParticipants: z
        .array(
            z.object({
                name: z
                    .string()
                    .trim()
                    .pipe(
                        maxLengthStringSchema(closingReportShortTextMaxLength),
                    ),
                registrationData: z
                    .string()
                    .trim()
                    .pipe(
                        maxLengthStringSchema(closingReportShortTextMaxLength),
                    ),
                nationality: z
                    .string()
                    .trim()
                    .pipe(
                        maxLengthStringSchema(closingReportShortTextMaxLength),
                    ),
                participationForm: participationFormSchema,
            }),
        )
        .max(closingReportMaxRows, {
            error: str.core.validation.maxCount,
        }),
    hasAppeals: z.boolean().nullable(),
    openingDecisionAppeal: appealSchema,
    awardDecisionAppeal: appealSchema,
    otherActionAppeal: appealSchema,
    commissionDecisionAppeal: appealSchema,
    awardDecisionPreliminaryExecution: preliminaryExecutionSchema,
    wasSuspended: z.boolean().nullable(),
    suspensionGrounds: textRows(closingReportLongTextMaxLength),
    terminationDecisionPreliminaryExecution: preliminaryExecutionSchema,
    concessionaireName: shortTextSchema,
    concessionaireEik: shortTextSchema,
    concessionaireOtherRegistration: shortTextSchema,
    concessionaireNationality: shortTextSchema,
    concessionaireParticipationForm: participationFormSchema,
    concessionaireIsSme: z.boolean().nullable(),
    concessionDurationMonths: monthsSchema,
    hasTermExtensions: z.boolean().nullable(),
    termExtensionMonths: monthsSchema,
    additionalInformation: optionalText(
        closingReportAdditionalInformationMaxLength,
    ),
});

// Flat rather than nested under `answers`, so a format issue and a
// completeness issue on the same answer carry the same path.
export const saveProcedureBatchClosingReportSchema =
    closingReportAnswersSchema.extend({ procedureId: uuIdSchema });

export type SaveProcedureBatchClosingReportFormInput = z.input<
    typeof saveProcedureBatchClosingReportSchema
>;
export type SaveProcedureBatchClosingReportInput = z.output<
    typeof saveProcedureBatchClosingReportSchema
>;
export type ClosingReportAnswersFormInput = z.input<
    typeof closingReportAnswersSchema
>;
