import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishConcessionWithoutStateGazetteIssueSchema = z.object({
    concessionPublicationId: uuIdSchema,
});

export type PublishConcessionWithoutStateGazetteIssueInput = z.input<
    typeof publishConcessionWithoutStateGazetteIssueSchema
>;
