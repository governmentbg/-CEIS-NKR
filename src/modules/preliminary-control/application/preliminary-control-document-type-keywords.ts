import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";

export const preliminaryControlDocumentTypeKeywords: Record<
    ProcedureBatchPreliminaryControlDocumentType,
    Keyword
> = {
    [ProcedureBatchPreliminaryControlDocumentType.Opinion]:
        str.preliminaryControl.documentTypes.opinion,
    [ProcedureBatchPreliminaryControlDocumentType.RecommendationsReport]:
        str.preliminaryControl.documentTypes.recommendationsReport,
};
