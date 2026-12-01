import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";

const councilApprovalKeywordByConcedentType: Record<ConcedentType, Keyword> = {
    [ConcedentType.State]:
        str.procedures.decision.versions.types.councilApproval.state,
    [ConcedentType.Municipal]:
        str.procedures.decision.versions.types.councilApproval.municipal,
};

export function councilApprovalDocumentTypeKeyword(
    concedentType: ConcedentType,
): Keyword {
    return councilApprovalKeywordByConcedentType[concedentType];
}
