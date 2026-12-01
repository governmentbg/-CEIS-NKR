import { describe, expect, it } from "vitest";

import type { SubscriberDigestRow } from "@/modules/subscriptions";
import { SubscriptionFilterType } from "@/modules/subscriptions";
import {
    collectDistinctSubscribedConcessionIds,
    collectDistinctSubscribedProcedureIds,
    groupNewConcessionsFiltersByCanonicalKey,
    groupNewProceduresFiltersByCanonicalKey,
} from "../../subscription-digest-matching";

function row(
    emailSubscriptionId: string,
    filters: SubscriberDigestRow["filters"],
): SubscriberDigestRow {
    return {
        emailSubscriptionId,
        email: `${emailSubscriptionId}@example.test`,
        locale: "bg",
        filters,
    };
}

describe("groupNewProceduresFiltersByCanonicalKey", () => {
    describe("success", () => {
        it("collapses the same canonical filter shared by different subscribers into one group", () => {
            // Arrange
            const canonicalFilterKey = '{"concessionName":"Sunny Beach"}';
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey,
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey,
                    },
                ]),
            ];

            // Act
            const groups = groupNewProceduresFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(1);
            expect(
                groups[0]?.rows.map((groupRow) => groupRow.emailSubscriptionId),
            ).toEqual(["subscription-1", "subscription-2"]);
            expect(groups[0]?.criteria).toEqual({
                concessionName: "Sunny Beach",
            });
        });

        it("keeps distinct canonical filters as separate groups", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey: "key-a",
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Mountain View" },
                        canonicalFilterKey: "key-b",
                    },
                ]),
            ];

            // Act
            const groups = groupNewProceduresFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(2);
        });

        it("ignores PROCEDURE_CHANGES filters", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-1" },
                        canonicalFilterKey: '{"procedureId":"procedure-1"}',
                    },
                ]),
            ];

            // Act
            const groups = groupNewProceduresFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(0);
        });
    });
});

describe("collectDistinctSubscribedProcedureIds", () => {
    describe("success", () => {
        it("collapses the same subscribed procedure across subscribers into one group", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-1" },
                        canonicalFilterKey: '{"procedureId":"procedure-1"}',
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-1" },
                        canonicalFilterKey: '{"procedureId":"procedure-1"}',
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedProcedureIds(rows);

            // Assert
            expect(groups).toHaveLength(1);
            expect(groups[0]?.procedureId).toBe("procedure-1");
            expect(
                groups[0]?.rows.map((groupRow) => groupRow.emailSubscriptionId),
            ).toEqual(["subscription-1", "subscription-2"]);
        });

        it("keeps distinct subscribed procedures as separate groups", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-1" },
                        canonicalFilterKey: '{"procedureId":"procedure-1"}',
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.ProcedureChanges,
                        filter: { procedureId: "procedure-2" },
                        canonicalFilterKey: '{"procedureId":"procedure-2"}',
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedProcedureIds(rows);

            // Assert
            expect(groups).toHaveLength(2);
        });

        it("ignores NEW_PROCEDURES filters", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewProcedures,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey: "key-a",
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedProcedureIds(rows);

            // Assert
            expect(groups).toHaveLength(0);
        });
    });
});

describe("groupNewConcessionsFiltersByCanonicalKey", () => {
    describe("success", () => {
        it("collapses the same canonical filter shared by different subscribers into one group", () => {
            // Arrange
            const canonicalFilterKey = '{"concessionName":"Sunny Beach"}';
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewConcessions,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey,
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.NewConcessions,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey,
                    },
                ]),
            ];

            // Act
            const groups = groupNewConcessionsFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(1);
            expect(
                groups[0]?.rows.map((groupRow) => groupRow.emailSubscriptionId),
            ).toEqual(["subscription-1", "subscription-2"]);
            expect(groups[0]?.criteria).toEqual({
                concessionName: "Sunny Beach",
            });
        });

        it("keeps distinct canonical filters as separate groups", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewConcessions,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey: "key-a",
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.NewConcessions,
                        filter: { concessionName: "Mountain View" },
                        canonicalFilterKey: "key-b",
                    },
                ]),
            ];

            // Act
            const groups = groupNewConcessionsFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(2);
        });

        it("ignores CONCESSION_CHANGES filters", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-1" },
                        canonicalFilterKey: '{"concessionId":"concession-1"}',
                    },
                ]),
            ];

            // Act
            const groups = groupNewConcessionsFiltersByCanonicalKey(rows);

            // Assert
            expect(groups).toHaveLength(0);
        });
    });
});

describe("collectDistinctSubscribedConcessionIds", () => {
    describe("success", () => {
        it("collapses the same subscribed concession across subscribers into one group", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-1" },
                        canonicalFilterKey: '{"concessionId":"concession-1"}',
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-1" },
                        canonicalFilterKey: '{"concessionId":"concession-1"}',
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedConcessionIds(rows);

            // Assert
            expect(groups).toHaveLength(1);
            expect(groups[0]?.concessionId).toBe("concession-1");
            expect(
                groups[0]?.rows.map((groupRow) => groupRow.emailSubscriptionId),
            ).toEqual(["subscription-1", "subscription-2"]);
        });

        it("keeps distinct subscribed concessions as separate groups", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-1" },
                        canonicalFilterKey: '{"concessionId":"concession-1"}',
                    },
                ]),
                row("subscription-2", [
                    {
                        type: SubscriptionFilterType.ConcessionChanges,
                        filter: { concessionId: "concession-2" },
                        canonicalFilterKey: '{"concessionId":"concession-2"}',
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedConcessionIds(rows);

            // Assert
            expect(groups).toHaveLength(2);
        });

        it("ignores NEW_CONCESSIONS filters", () => {
            // Arrange
            const rows = [
                row("subscription-1", [
                    {
                        type: SubscriptionFilterType.NewConcessions,
                        filter: { concessionName: "Sunny Beach" },
                        canonicalFilterKey: "key-a",
                    },
                ]),
            ];

            // Act
            const groups = collectDistinctSubscribedConcessionIds(rows);

            // Assert
            expect(groups).toHaveLength(0);
        });
    });
});
