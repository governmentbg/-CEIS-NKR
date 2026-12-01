import { describe, expect, it } from "vitest";

import { formatIsoCalendarDate } from "@/building-blocks/domain/calendar-date";
import { publicConcessionFilterParam } from "../../components/public-concession-register-filters";
import {
    emptyPublicConcessionSearchDraft,
    toPublicConcessionSearchQuery,
} from "../../components/public-concession-search-params";

describe("toPublicConcessionSearchQuery", () => {
    describe("success", () => {
        it("returns an empty query when no criterion is applied", () => {
            // Act
            const query = toPublicConcessionSearchQuery(
                emptyPublicConcessionSearchDraft,
            );

            // Assert
            expect(query).toBe("");
        });

        it("carries applied criteria under their parameter names, trimmed and joined, with the sort", () => {
            // Arrange
            const openedFrom = new Date("2026-02-04T00:00:00.000Z");
            const draft = {
                ...emptyPublicConcessionSearchDraft,
                publicationNumber: "  2026/0001 ",
                concessionKinds: ["works", "services"],
                threshold: "above",
                openedFrom,
                sortBy: "publicationDate",
                sortDirection: "desc",
            } as never;
            const expected = new URLSearchParams([
                [publicConcessionFilterParam.publicationNumber, "2026/0001"],
                [publicConcessionFilterParam.concessionKinds, "works,services"],
                [publicConcessionFilterParam.threshold, "above"],
                [
                    publicConcessionFilterParam.openedFrom,
                    formatIsoCalendarDate(openedFrom),
                ],
                ["sort", "publicationDate"],
                ["dir", "desc"],
            ]);

            // Act
            const query = toPublicConcessionSearchQuery(draft);

            // Assert
            expect(query).toBe(expected.toString());
        });
    });
});
