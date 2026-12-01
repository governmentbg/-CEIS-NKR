import { describe, expect, it } from "vitest";

import {
    ProcedureBatchTimelineKind,
    resolveProcedureBatchTimelinePosition,
} from "../../procedure-batch-timeline";

const originalId = "019ee082-1de6-7000-a92b-01af505a2b01";
const firstRepeatId = "019ee082-1de6-7000-a92b-01af505a2b02";
const secondRepeatId = "019ee082-1de6-7000-a92b-01af505a2b03";
const original = { id: originalId, repeatOfProcedureId: null };
const firstRepeat = { id: firstRepeatId, repeatOfProcedureId: originalId };
const secondRepeat = {
    id: secondRepeatId,
    repeatOfProcedureId: firstRepeatId,
};
const batch = [original, firstRepeat, secondRepeat];

describe("resolveProcedureBatchTimelinePosition", () => {
    describe("success", () => {
        it("places the original first among every procedure of the file", () => {
            // Act
            const position = resolveProcedureBatchTimelinePosition(
                batch,
                originalId,
            );

            // Assert
            expect(position).toEqual({
                kind: ProcedureBatchTimelineKind.Original,
                ordinal: 1,
                total: batch.length,
            });
        });

        it("places a repeat of a repeat by its creation order", () => {
            // Act
            const position = resolveProcedureBatchTimelinePosition(
                batch,
                secondRepeatId,
            );

            // Assert
            expect(position).toEqual({
                kind: ProcedureBatchTimelineKind.Repeat,
                ordinal: 3,
                total: batch.length,
            });
        });

        it("reads the kind from the repeat link rather than from the position", () => {
            // Arrange
            const visibleProcedures = [firstRepeat, secondRepeat];

            // Act
            const position = resolveProcedureBatchTimelinePosition(
                visibleProcedures,
                firstRepeatId,
            );

            // Assert
            expect(position).toEqual({
                kind: ProcedureBatchTimelineKind.Repeat,
                ordinal: 1,
                total: visibleProcedures.length,
            });
        });

        it("returns null for a file holding a single procedure", () => {
            // Act
            const position = resolveProcedureBatchTimelinePosition(
                [original],
                originalId,
            );

            // Assert
            expect(position).toBeNull();
        });

        it("returns null for a procedure the file does not list", () => {
            // Act
            const position = resolveProcedureBatchTimelinePosition(
                [original, firstRepeat],
                secondRepeatId,
            );

            // Assert
            expect(position).toBeNull();
        });
    });
});
