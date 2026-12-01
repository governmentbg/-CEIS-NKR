import { z } from "zod";

import {
    calendarDateSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import { ProcedureConcessionSubjectType } from "../../domain/concession-subject-type";

// The contract term and value, editable under every law.
//
// The schema settles the wire shape only; every bound, length and cross-field
// rule is the entity's, so the issues an autosave reports name the form's own
// fields rather than a nested request path.
const contractFieldsSchema = z.object({
    contractValueEur: z.number().nullable(),
    contractSignedOn: calendarDateSchema.nullable(),
    contractStartsOn: calendarDateSchema.nullable(),
    contractDurationMonths: z.number().int().nullable(),
});

// What the register records about the concession itself. One shape for every
// law: a ЗК concession starts out holding what its procedure said, and correcting
// that afterwards is what an amendment is for
// (docs/adr/0013-concession-amendment-publication-forms.md).
const concessionDataSchema = z.object({
    concessionName: z.string(),
    concedentName: z.string(),
    jointConcedentNames: z.array(
        z.object({ organizationId: uuIdSchema, concedentName: z.string() }),
    ),
    subjectShortDescription: z.string().nullable(),
    objectShortDescription: z.string().nullable(),
    concessionTerritory: z.string().nullable(),
    placesOfPerformance: z.array(
        z.object({
            settlement: z.string(),
            municipality: z.string(),
            nutsCode: z.string(),
        }),
    ),
    geoLat: z.number().nullable(),
    geoLng: z.number().nullable(),
    awardDecisionNumber: z.string().nullable(),
    awardDecisionDate: calendarDateSchema.nullable(),
    awardedParticipantRank: z.enum(AwardedParticipantRank).nullable(),
    awardedParticipantRankOtherExplanation: z.string().nullable(),
    mainCpvCode: z.string().nullable(),
    additionalCpvCodes: z.array(z.string()),
    estimatedValueEur: z.number().nullable(),
    worksVolume: z.string().nullable(),
    // The row key is carried by the wire shape rather than minted here: it is
    // what pairs an amended row with the row it changed, so a round trip through
    // the form has to bring it back or every edit would read as a delete plus an
    // insert.
    services: z.array(
        z.object({
            key: uuIdSchema,
            name: z.string(),
            cpvCode: z.string(),
            priceEur: z.number().nullable(),
        }),
    ),
    economicActivities: z.array(
        z.object({
            key: uuIdSchema,
            description: z.string(),
        }),
    ),
    investmentProgramAmountEur: z.number().nullable(),
    minimumConcessionRemunerationEur: z.number().nullable(),
    concessionPaymentsEur: z.number().nullable(),
    euFundedProject: z.boolean().nullable(),
    euProjectInformation: z.string().nullable(),
    concessionaireName: z.string().nullable(),
    concessionaireRegistrationData: z.string().nullable(),
    concessionaireNationality: z.string().nullable(),
    concessionaireIsGroup: z.boolean().nullable(),
    concessionaireGroupMembers: z
        .array(
            z.object({
                name: z.string(),
                registrationData: z.string(),
            }),
        )
        .nullable(),
    concessionaireGroupRepresentative: z.string().nullable(),
});

// Sent only for a concession that chooses its subject; the entity refuses it
// for every other, and a legacy one unless the concession is migrated.
const subjectSchema = z.object({
    concessionSubjectType: z.enum(ProcedureConcessionSubjectType).nullable(),
    constructionSubTypes: z.array(z.string()),
    servicesSubTypes: z.array(z.string()),
});

export const updateConcessionBasicDataSchema = contractFieldsSchema
    .extend(concessionDataSchema.shape)
    .extend({ concessionId: uuIdSchema, subject: subjectSchema.optional() });

export type UpdateConcessionBasicDataFormInput = z.input<
    typeof updateConcessionBasicDataSchema
>;
export type UpdateConcessionBasicDataInput = z.output<
    typeof updateConcessionBasicDataSchema
>;
