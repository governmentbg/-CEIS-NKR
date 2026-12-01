import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { getSignedTerminationDecisionDownloadUrlUseCase } from "../../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url";
import { TerminationDecision } from "../../domain/termination-decision";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";

describe("getSignedTerminationDecisionDownloadUrlUseCase", () => {
    describe("failure", () => {
        it("responds not found when the termination decision has no signed document", async () => {
            // Arrange
            const terminationDecision = new TerminationDecision({
                id: "019ee082-2000-7000-a92b-02af505a2bb6",
                procedureId: "019ee082-1de6-7000-a92b-01af505a2bb6",
                isForProcedureAboveEuropeanThreshold: false,
                isForOpenProcedure: true,
                status: TerminationDecisionStatus.Draft,
                signedTerminationDecisionDocumentId: null,
            } as never);

            // Act
            const result =
                await getSignedTerminationDecisionDownloadUrlUseCase(
                    terminationDecision,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });
    });
});
