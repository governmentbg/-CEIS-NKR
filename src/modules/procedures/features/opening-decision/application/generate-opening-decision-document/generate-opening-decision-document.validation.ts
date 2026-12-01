import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";

export const generateOpeningDecisionDocumentSchema = z.object({
    openingDecisionId: uuIdSchema,
    type: z.enum(
        Object.values(OpeningDecisionDocumentType) as [string, ...string[]],
    ),
});

export type GenerateOpeningDecisionDocumentFormInput = z.input<
    typeof generateOpeningDecisionDocumentSchema
>;
export type GenerateOpeningDecisionDocumentInput = z.output<
    typeof generateOpeningDecisionDocumentSchema
>;
