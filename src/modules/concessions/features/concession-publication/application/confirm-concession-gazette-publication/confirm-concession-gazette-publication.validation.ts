import { z } from "zod";

import {
    calendarDateSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

// The wire shape only. Both fields being present, the issue number's length and
// the rule that its date cannot be in the future are the entity's, so the issues
// reported name the panel's own two fields rather than a nested request path.
//
// The date is nullable here for the same reason the issue number is not
// `requiredStringSchema`: an unanswered field has to reach the entity to come
// back as a localized `required` issue against its own path. Rejecting the null
// at the wire would report a type mismatch instead, which no keyword translates.
export const confirmConcessionGazettePublicationSchema = z.object({
    concessionPublicationId: uuIdSchema,
    stateGazetteIssueNumber: z.string(),
    stateGazetteIssueDate: calendarDateSchema.nullable(),
});

export type ConfirmConcessionGazettePublicationInput = z.input<
    typeof confirmConcessionGazettePublicationSchema
>;
