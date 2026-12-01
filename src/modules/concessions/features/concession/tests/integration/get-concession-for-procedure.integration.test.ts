import { describe, expect, it } from "vitest";

import { createOriginProcedure } from "@/tests/integration/origin-procedure-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { getConcessionForProcedure } from "../../application/get-concession-for-procedure/get-concession-for-procedure";

const missingId = "00000000-0000-4000-8000-000000000000";

describe("getConcessionForProcedure", () => {
    describe("success", () => {
        it("returns the concession an officer's own procedure produced", async () => {
            // Arrange
            const concessionName = uniqueName("Концесия от процедура");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Origin Municipality"),
                concedentName: uniqueName("Origin Concedent"),
            });
            const procedureId = await createOriginProcedure();
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: true,
                concessionName,
                procedureId,
            });

            // Act
            const concession = await getConcessionForProcedure(procedureId);

            // Assert
            expect(concession?.id).toBe(concessionId);
            expect(concession?.concedentOrganizationId).toBe(organizationId);
            expect(concession?.concessionName).toBe(concessionName);
            expect(concession?.publicationNumber).toBeNull();
        });

        it("returns null for a procedure that has produced no concession", async () => {
            // Arrange
            await createConcessionOfficer({
                organizationName: uniqueName("Barren Municipality"),
                concedentName: uniqueName("Barren Concedent"),
            });
            const procedureId = await createOriginProcedure();

            // Act
            const concession = await getConcessionForProcedure(procedureId);

            // Assert
            expect(concession).toBeNull();
        });

        it("returns null for a procedure that does not exist", async () => {
            // Arrange
            await createConcessionOfficer({
                organizationName: uniqueName("Missing Municipality"),
                concedentName: uniqueName("Missing Concedent"),
            });

            // Act
            const concession = await getConcessionForProcedure(missingId);

            // Assert
            expect(concession).toBeNull();
        });

        // A banner nobody may follow is worse than no banner: the use case
        // answers null rather than throwing, so a foreign officer who may still
        // read the procedure sees the workspace without a dead link.
        it("returns null for an officer of another concedent", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Owner Municipality"),
                concedentName: uniqueName("Owner Concedent"),
            });
            const procedureId = await createOriginProcedure();
            await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: true,
                concessionName: uniqueName("Концесия от процедура"),
                procedureId,
            });
            await createConcessionOfficer({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Concedent"),
            });

            // Act
            const concession = await getConcessionForProcedure(procedureId);

            // Assert
            expect(concession).toBeNull();
        });

        it("returns null for the procedure id of a concession created under a special law", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Special Municipality"),
                concedentName: uniqueName("Special Concedent"),
            });
            await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Концесия за морски плаж"),
            });
            const procedureId = await createOriginProcedure();

            // Act
            const concession = await getConcessionForProcedure(procedureId);

            // Assert
            expect(concession).toBeNull();
        });
    });
});
