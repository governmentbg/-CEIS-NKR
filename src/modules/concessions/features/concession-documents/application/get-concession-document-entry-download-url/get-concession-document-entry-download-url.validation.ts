import { z } from "zod";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const getConcessionDocumentEntryDownloadUrlSchema = z.object({
    concessionDocumentId: uuIdSchema,
    concessionDocumentEntryId: uuIdSchema,
});

export type GetConcessionDocumentEntryDownloadUrlFormInput = z.input<
    typeof getConcessionDocumentEntryDownloadUrlSchema
>;
export type GetConcessionDocumentEntryDownloadUrlInput = z.output<
    typeof getConcessionDocumentEntryDownloadUrlSchema
>;
