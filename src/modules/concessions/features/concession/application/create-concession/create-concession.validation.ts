import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import {
    maxLengthStringSchema,
    requiredStringSchema,
} from "@/building-blocks/application/validation";
import { specialConcessionLaws } from "@/building-blocks/domain/concession-law";
import { StringType } from "@/building-blocks/domain/string-type";

// The wire-level bound. Above the European threshold the entity narrows it to
// TED's 400 characters, exactly as it does for a procedure-born concession.
const concessionNameSchema = requiredStringSchema.pipe(
    maxLengthStringSchema(StringType.Text1000),
);

// Two kinds, so a ЗК threshold and a special law can never arrive together. The
// special-law enum still refuses ЗК, and `Concession.create` refuses it again;
// a ЗК concession created here is always one under Приложение № 4 към чл. 26
// ЗК (docs/adr/0023-zk-annex4-exception-concessions.md).
export const createConcessionSchema = z.discriminatedUnion("kind", [
    z.object({
        kind: z.literal("specialLaw"),
        law: z.enum(specialConcessionLaws, {
            error: str.concessions.errors.manualCreationLawUnsupported,
        }),
        concessionName: concessionNameSchema,
    }),
    z.object({
        kind: z.literal("zkAnnex4Exception"),
        isAboveEuropeanThreshold: z.boolean(),
        concessionName: concessionNameSchema,
    }),
]);

export type CreateConcessionFormInput = z.input<typeof createConcessionSchema>;
export type CreateConcessionValidatedInput = z.output<
    typeof createConcessionSchema
>;
