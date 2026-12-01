import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { ConcessionaireSelectionDecisionStatus } from "../domain/concessionaire-selection-decision-status";

const statuses = str.procedures.concessionaireSelectionDecision.statuses;

export function concessionaireSelectionDecisionStatusKeyword(
    status: ConcessionaireSelectionDecisionStatus,
): Keyword {
    switch (status) {
        case ConcessionaireSelectionDecisionStatus.Draft:
            return statuses.draft;
        case ConcessionaireSelectionDecisionStatus.ReadyForDownload:
            return statuses.readyForDownload;
        case ConcessionaireSelectionDecisionStatus.ReadyForSign:
            return statuses.readyForSign;
        case ConcessionaireSelectionDecisionStatus.Signed:
            return statuses.signed;
    }
}
