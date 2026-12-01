import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { councilApprovalDocumentTypeKeyword } from "../../components/decision-council-approval-keyword";

describe("councilApprovalDocumentTypeKeyword", () => {
    describe("success", () => {
        it("returns the Council of Ministers keyword for a state concedent", () => {
            // Arrange & Act
            const keyword = councilApprovalDocumentTypeKeyword(
                ConcedentType.State,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.decision.versions.types.councilApproval.state,
            );
        });

        it("returns the municipal council keyword for a municipal concedent", () => {
            // Arrange & Act
            const keyword = councilApprovalDocumentTypeKeyword(
                ConcedentType.Municipal,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.decision.versions.types.councilApproval
                    .municipal,
            );
        });
    });
});
