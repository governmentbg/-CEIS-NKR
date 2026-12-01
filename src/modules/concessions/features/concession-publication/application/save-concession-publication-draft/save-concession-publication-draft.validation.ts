import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { maxRepeatableInstances } from "@/building-blocks/publication-forms-shared/domain";

const answersSchema = z.object({
    formKey: z.string(),
    providerVersion: z.string(),
    values: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
    repeatableInstances: z.record(
        z.string(),
        z.number().int().min(0).max(maxRepeatableInstances),
    ),
});

export const saveConcessionPublicationDraftSchema = z.object({
    concessionPublicationId: uuIdSchema,
    answers: answersSchema,
});

export type SaveConcessionPublicationDraftInput = z.input<
    typeof saveConcessionPublicationDraftSchema
>;
