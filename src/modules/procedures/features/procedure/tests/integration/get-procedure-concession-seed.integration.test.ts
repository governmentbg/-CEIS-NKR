import { describe, expect, it } from "vitest";

import { createCompletedProcedure } from "@/tests/integration/completed-procedure-initial-data-factory";

import { getProcedureConcessionSeed } from "../../application/get-procedure-concession-seed/get-procedure-concession-seed";

describe("getProcedureConcessionSeed", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("seeds the concessionaire and the contract value from the award decision", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "Seed First",
            });

            // Act
            const seed = await getProcedureConcessionSeed(
                procedure.procedureId,
            );

            // Assert
            expect(seed?.concessionaireName).toBe(
                procedure.awardedParticipant.name,
            );
            expect(seed?.contractValueEur).toBe(procedure.concessionValueEur);
            expect(seed?.awardDecisionNumber).toBe(
                procedure.awardDecisionNumber,
            );
        });

        it("seeds the second-ranked participant and that decision's contract value once the second award supersedes the first", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "Seed Second",
                awardsSecondRankedParticipant: true,
            });

            // Act
            const seed = await getProcedureConcessionSeed(
                procedure.procedureId,
            );

            // Assert
            expect(seed?.concessionaireName).toBe(
                procedure.awardedParticipant.name,
            );
            expect(seed?.concessionaireRegistrationData).toBe(
                procedure.awardedParticipant.registrationData,
            );
            expect(seed?.contractValueEur).toBe(procedure.concessionValueEur);
            expect(seed?.awardDecisionNumber).toBe(
                procedure.awardDecisionNumber,
            );
        });
    });
});
