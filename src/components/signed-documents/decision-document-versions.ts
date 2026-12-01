import type { DecisionDocumentVersion } from "./decision-versions-dialog";

type DecisionDocumentSummary<TStatus extends string> = {
    readonly id: string;
    readonly status: TStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

function toDecisionDocumentVersions<TStatus extends string>(
    documents: ReadonlyArray<DecisionDocumentSummary<TStatus>>,
    activeStatus: TStatus,
): ReadonlyArray<DecisionDocumentVersion> {
    return documents
        .toSorted(
            (left, right) =>
                right.createdAt.getTime() - left.createdAt.getTime(),
        )
        .map((document) => ({
            id: document.id,
            isActive: document.status === activeStatus,
            generatedAt: document.createdAt,
            archivedAt: document.updatedAt,
        }));
}

export type { DecisionDocumentSummary };
export { toDecisionDocumentVersions };
