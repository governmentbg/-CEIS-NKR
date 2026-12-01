import { z } from "zod";

import { uuIdSchema } from "@/building-blocks/application/validation";

export const publishProcedureWithoutStateGazetteIssueSchema = z.object({
    procedurePublicationId: uuIdSchema,
});

export type PublishProcedureWithoutStateGazetteIssueInput = z.input<
    typeof publishProcedureWithoutStateGazetteIssueSchema
>;
