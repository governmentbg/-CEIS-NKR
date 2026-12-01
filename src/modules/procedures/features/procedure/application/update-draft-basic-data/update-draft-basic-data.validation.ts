import { z } from "zod";

import {
    maxLengthStringSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import { StringType } from "@/building-blocks/domain/string-type";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureType } from "../../domain/procedure-type";

export const updateDraftBasicDataSchema = z.object({
    procedureId: uuIdSchema,
    // The wire schema settles the shape only; the exact bound — 400 chars above
    // the EU threshold (TED's eForms BT-21 limit), 1000 below it — is the
    // entity's, since only the `Procedure` itself knows which applies.
    concessionName: requiredStringSchema.pipe(
        maxLengthStringSchema(StringType.Text1000),
    ),
    concedentName: z.string().optional(),
    jointConcedentNames: z
        .array(
            z.object({ organizationId: uuIdSchema, concedentName: z.string() }),
        )
        .optional(),
    concessionSubjectType: z
        .enum(Object.values(ConcessionSubjectType) as [string, ...string[]])
        .nullable()
        .optional(),
    constructionSubTypes: z.array(z.string()).optional(),
    servicesSubTypes: z.array(z.string()).optional(),
    isSectorActivity: z.boolean().nullable().optional(),
    isReservedConcession: z.boolean().nullable().optional(),
    subjectShortDescription: z.string().nullable().optional(),
    cpvMain: z.string().nullable().optional(),
    cpvAdditional: z.array(z.string()).optional(),
    businessActivities: z
        .array(
            z.object({
                key: uuIdSchema,
                description: z.string(),
            }),
        )
        .optional(),
    objectSettlement: z.string().nullable().optional(),
    objectMunicipality: z.string().nullable().optional(),
    objectNutsCode: z.string().nullable().optional(),
    objectShortDescription: z.string().nullable().optional(),
    concessionTerritory: z.string().nullable().optional(),
    hasAccessories: z.boolean().nullable().optional(),
    accessoriesDescription: z.string().nullable().optional(),
    geoLat: z.number().nullable().optional(),
    geoLng: z.number().nullable().optional(),
    estimatedValueEur: z.number().nullable().optional(),
    maxDurationMonths: z.number().int().nullable().optional(),
    durationCanChangeByOffer: z.boolean().nullable().optional(),
    procedureType: z
        .enum(Object.values(ProcedureType) as [string, ...string[]])
        .nullable()
        .optional(),
    submissionDeadline: z.date().nullable().optional(),
    awardCriteria: z
        .array(
            z.object({
                criterionName: z.string(),
                relativeWeight: z.number(),
            }),
        )
        .nullable()
        .optional(),
    euFunded: z.boolean().nullable().optional(),
    euProjectInfo: z.string().nullable().optional(),
});

export type UpdateDraftBasicDataFormInput = z.input<
    typeof updateDraftBasicDataSchema
>;
export type UpdateDraftBasicDataInput = z.output<
    typeof updateDraftBasicDataSchema
>;
