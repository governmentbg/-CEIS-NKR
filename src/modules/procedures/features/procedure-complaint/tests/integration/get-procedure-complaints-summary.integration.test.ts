import { describe, expect, it } from "vitest";

import { getProcedureComplaintsSummary } from "../../application/get-procedure-complaints-summary/get-procedure-complaints-summary";
import {
    createDraftProcedureComplaint,
    createPublishedProcedure,
    createPublishedProcedureComplaint,
    fillAnotherComplaintOnProcedure,
} from "./procedure-complaint-initial-data-factory";

describe("getProcedureComplaintsSummary", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("reports a draft complaint as live and none as published", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedureComplaint({
                namePrefix: "Summary Draft",
            });

            // Act
            const summary = await getProcedureComplaintsSummary(procedureId);

            // Assert
            expect(summary).toEqual({
                hasLiveComplaint: true,
                hasPublishedComplaint: false,
            });
        });

        it("reports a published complaint as published and not live", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedureComplaint({
                namePrefix: "Summary Published",
            });

            // Act
            const summary = await getProcedureComplaintsSummary(procedureId);

            // Assert
            expect(summary).toEqual({
                hasLiveComplaint: false,
                hasPublishedComplaint: true,
            });
        });

        it("reports both when a filled complaint sits beside a published one", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedureComplaint({
                namePrefix: "Summary Mixed",
            });
            await fillAnotherComplaintOnProcedure({ procedureId });

            // Act
            const summary = await getProcedureComplaintsSummary(procedureId);

            // Assert
            expect(summary).toEqual({
                hasLiveComplaint: true,
                hasPublishedComplaint: true,
            });
        });

        it("reports neither for a procedure without a complaint file", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "Summary None",
            });

            // Act
            const summary = await getProcedureComplaintsSummary(procedureId);

            // Assert
            expect(summary).toEqual({
                hasLiveComplaint: false,
                hasPublishedComplaint: false,
            });
        });
    });
});
