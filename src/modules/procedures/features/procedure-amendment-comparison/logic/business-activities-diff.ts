import type { ProcedureBusinessActivity } from "../../procedure";

export interface BusinessActivityChange {
    readonly key: string;
    readonly oldDescription: string;
    readonly newDescription: string;
}

export interface BusinessActivitiesDiff {
    readonly added: readonly ProcedureBusinessActivity[];
    readonly removed: readonly ProcedureBusinessActivity[];
    readonly changed: readonly BusinessActivityChange[];
}

// Matched by key rather than position or content: an amendment may reorder or
// edit a row freely, and the key is what identifies "the same activity" across
// the two snapshots.
export function diffBusinessActivities(
    original: readonly ProcedureBusinessActivity[],
    amendment: readonly ProcedureBusinessActivity[],
): BusinessActivitiesDiff {
    const originalByKey = new Map(
        original.map((activity) => [activity.key, activity]),
    );
    const amendmentByKey = new Map(
        amendment.map((activity) => [activity.key, activity]),
    );

    const added = amendment.filter(
        (activity) => !originalByKey.has(activity.key),
    );
    const removed = original.filter(
        (activity) => !amendmentByKey.has(activity.key),
    );
    const changed: BusinessActivityChange[] = [];

    for (const [key, originalActivity] of originalByKey) {
        const amendmentActivity = amendmentByKey.get(key);

        if (
            amendmentActivity &&
            amendmentActivity.description !== originalActivity.description
        ) {
            changed.push({
                key,
                oldDescription: originalActivity.description,
                newDescription: amendmentActivity.description,
            });
        }
    }

    return { added, removed, changed };
}
