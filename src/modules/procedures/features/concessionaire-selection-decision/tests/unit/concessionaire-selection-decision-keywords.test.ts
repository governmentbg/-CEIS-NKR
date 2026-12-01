import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-keywords";
import { concessionaireSelectionDecisionStatusKeyword } from "../../components/concessionaire-selection-decision-keywords";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";

const statuses = str.procedures.concessionaireSelectionDecision.statuses;

describe("concessionaireSelectionDecisionStatusKeyword", () => {
    describe("success", () => {
        it.each([
            [ConcessionaireSelectionDecisionStatus.Draft, statuses.draft],
            [
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
                statuses.readyForDownload,
            ],
            [
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
                statuses.readyForSign,
            ],
            [ConcessionaireSelectionDecisionStatus.Signed, statuses.signed],
        ])("maps the %s status to its keyword", (status, expectedKeyword) => {
            // Arrange
            const decisionStatus = status;

            // Act
            const keyword =
                concessionaireSelectionDecisionStatusKeyword(decisionStatus);

            // Assert
            expect(keyword).toBe(expectedKeyword);
        });
    });
});
