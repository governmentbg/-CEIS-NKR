import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { signedDecisionKinds } from "../../domain/signed-decision-kind";

export const getPublicSignedDecisionDownloadUrlSchema = z.object({
    kind: z.enum(signedDecisionKinds),
    decisionId: uuIdSchema,
});

export type GetPublicSignedDecisionDownloadUrlInput = z.output<
    typeof getPublicSignedDecisionDownloadUrlSchema
>;
