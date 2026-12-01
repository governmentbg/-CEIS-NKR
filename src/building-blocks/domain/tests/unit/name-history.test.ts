import { describe, expect, it } from "vitest";

import {
    buildNameHistoryTimeline,
    deserializeNameHistory,
    type NameHistoryEntry,
    serializeNameHistory,
    toChronologicalOrder,
} from "../../name-history";

describe("serializeNameHistory", () => {
    describe("success", () => {
        it("returns null for an empty history", () => {
            // Arrange
            const entries: NameHistoryEntry[] = [];

            // Act
            const result = serializeNameHistory(entries);

            // Assert
            expect(result).toBeNull();
        });

        it("round-trips through deserializeNameHistory", () => {
            // Arrange
            const entries: NameHistoryEntry[] = [
                {
                    oldName: "Old Name",
                    fromDate: new Date("2020-01-01T00:00:00.000Z"),
                    toDate: new Date("2021-01-01T00:00:00.000Z"),
                },
            ];

            // Act
            const serialized = serializeNameHistory(entries);
            const result = deserializeNameHistory(serialized);

            // Assert
            expect(result).toEqual(entries);
        });
    });
});

describe("deserializeNameHistory", () => {
    describe("success", () => {
        it("returns an empty array for null", () => {
            // Arrange
            const raw = null;

            // Act
            const result = deserializeNameHistory(raw);

            // Assert
            expect(result).toEqual([]);
        });
    });
});

describe("toChronologicalOrder", () => {
    describe("success", () => {
        it("reverses a newest-first (display order) array", () => {
            // Arrange
            const oldest: NameHistoryEntry = {
                oldName: "First Name",
                fromDate: new Date("2020-01-01T00:00:00.000Z"),
                toDate: new Date("2021-01-01T00:00:00.000Z"),
            };
            const newest: NameHistoryEntry = {
                oldName: "Second Name",
                fromDate: new Date("2021-01-01T00:00:00.000Z"),
                toDate: new Date("2022-01-01T00:00:00.000Z"),
            };
            const displayOrderEntries = [newest, oldest];

            // Act
            const result = toChronologicalOrder(displayOrderEntries);

            // Assert
            expect(result).toEqual([oldest, newest]);
        });
    });
});

describe("buildNameHistoryTimeline", () => {
    describe("success", () => {
        it("returns only the current name when there is no past entry", () => {
            // Arrange
            const currentName = "Acme Concedent";
            const createdAt = new Date("2020-01-01T00:00:00.000Z");

            // Act
            const result = buildNameHistoryTimeline(currentName, createdAt, []);

            // Assert
            expect(result).toEqual([
                { name: currentName, fromDate: createdAt, toDate: null },
            ]);
        });

        it("chains the current name's fromDate from the most recent rename", () => {
            // Arrange: chronological, oldest-first — the order persisted to
            // and read back from the database.
            const currentName = "Third Name";
            const createdAt = new Date("2020-01-01T00:00:00.000Z");
            const middleDate = new Date("2021-01-01T00:00:00.000Z");
            const mostRecentToDate = new Date("2022-01-01T00:00:00.000Z");
            const pastEntries: NameHistoryEntry[] = [
                {
                    oldName: "First Name",
                    fromDate: createdAt,
                    toDate: middleDate,
                },
                {
                    oldName: "Second Name",
                    fromDate: middleDate,
                    toDate: mostRecentToDate,
                },
            ];

            // Act
            const result = buildNameHistoryTimeline(
                currentName,
                createdAt,
                pastEntries,
            );

            // Assert: newest-first for display.
            expect(result).toEqual([
                {
                    name: currentName,
                    fromDate: mostRecentToDate,
                    toDate: null,
                },
                {
                    name: "Second Name",
                    fromDate: pastEntries[1]?.fromDate,
                    toDate: pastEntries[1]?.toDate,
                },
                {
                    name: "First Name",
                    fromDate: pastEntries[0]?.fromDate,
                    toDate: pastEntries[0]?.toDate,
                },
            ]);
        });
    });
});
