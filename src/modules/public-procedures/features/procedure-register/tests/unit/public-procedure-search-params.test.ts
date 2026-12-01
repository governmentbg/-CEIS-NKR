import { describe, expect, it } from "vitest";

import { publicProcedureFilterParam } from "../../components/public-procedure-register-filters";
import {
    emptyPublicProcedureSearchDraft,
    type PublicProcedureSearchDraft,
    toPublicProcedureSearchQuery,
} from "../../components/public-procedure-search-params";
import {
    ConcessionKind,
    PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    PublicProcedureStatus,
    PublicProcedureType,
} from "../../domain/public-procedure-register-query";

const openedFrom = new Date("2026-02-04T12:00:00.000Z");
const openedFromParam = "2026-02-04";
const resumedTo = new Date("2026-10-01T12:00:00.000Z");
const resumedToParam = "2026-10-01";

function toParams(query: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(query));
}

describe("toPublicProcedureSearchQuery", () => {
    describe("success", () => {
        it("returns an empty query for a draft without any criterion", () => {
            // Arrange
            const draft = emptyPublicProcedureSearchDraft;

            // Act
            const query = toPublicProcedureSearchQuery(draft);

            // Assert
            expect(query).toBe("");
        });

        it("writes every filled criterion under its URL parameter, trimming text values and joining lists", () => {
            // Arrange
            const draft: PublicProcedureSearchDraft = {
                ...emptyPublicProcedureSearchDraft,
                publicationNumber: "  121-353  ",
                concessionName: " Harbour ",
                concedentName: " Riverside ",
                concessionKinds: [ConcessionKind.Joint, ConcessionKind.State],
                procedureTypes: [PublicProcedureType.Open],
                subjectTypes: [
                    PublicConcessionSubjectType.Construction,
                    PublicConcessionSubjectType.Services,
                ],
                statuses: [
                    PublicProcedureStatus.Open,
                    PublicProcedureStatus.Completed,
                ],
                threshold: "above",
                batchStatus: PublicProcedureBatchStatus.Open,
                openedFrom,
                resumedTo,
                relatedConcession: "with",
            };

            // Act
            const query = toPublicProcedureSearchQuery(draft);

            // Assert
            expect(toParams(query)).toEqual({
                [publicProcedureFilterParam.publicationNumber]: "121-353",
                [publicProcedureFilterParam.concessionName]: "Harbour",
                [publicProcedureFilterParam.concedentName]: "Riverside",
                [publicProcedureFilterParam.concessionKinds]: `${ConcessionKind.Joint},${ConcessionKind.State}`,
                [publicProcedureFilterParam.procedureTypes]:
                    PublicProcedureType.Open,
                [publicProcedureFilterParam.subjectTypes]: `${PublicConcessionSubjectType.Construction},${PublicConcessionSubjectType.Services}`,
                [publicProcedureFilterParam.statuses]: `${PublicProcedureStatus.Open},${PublicProcedureStatus.Completed}`,
                [publicProcedureFilterParam.threshold]: "above",
                [publicProcedureFilterParam.batchStatus]:
                    PublicProcedureBatchStatus.Open,
                [publicProcedureFilterParam.openedFrom]: openedFromParam,
                [publicProcedureFilterParam.resumedTo]: resumedToParam,
                [publicProcedureFilterParam.relatedConcession]: "with",
            });
        });

        it("adds the sort column and direction only when a column is chosen", () => {
            // Arrange
            const draft: PublicProcedureSearchDraft = {
                ...emptyPublicProcedureSearchDraft,
                sortBy: "concessionName",
                sortDirection: "desc",
            };

            // Act
            const query = toPublicProcedureSearchQuery(draft);

            // Assert
            expect(toParams(query)).toEqual({
                sort: "concessionName",
                dir: "desc",
            });
        });
    });
});
