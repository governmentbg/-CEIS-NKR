import { formatDecimal } from "@/building-blocks/application/format";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { AwardCriterion } from "../../procedure";

export interface AwardCriterionWeightChange {
    readonly criterionName: string;
    readonly oldWeight: string;
    readonly newWeight: string;
}

export interface AwardCriterionChange {
    readonly criterionName: string;
    readonly relativeWeight: string;
}

export interface AwardCriteriaDiff {
    readonly added: readonly AwardCriterionChange[];
    readonly removed: readonly AwardCriterionChange[];
    readonly weightChanged: readonly AwardCriterionWeightChange[];
}

// Matched by criterionName rather than position: an amendment reorders or
// replaces criteria freely, and only the name identifies "the same criterion"
// across the two snapshots.
export function diffAwardCriteria(
    original: readonly AwardCriterion[] | null,
    amendment: readonly AwardCriterion[] | null,
    locale: CultureType,
): AwardCriteriaDiff {
    const originalByName = new Map(
        (original ?? []).map((criterion) => [
            criterion.criterionName,
            criterion,
        ]),
    );
    const amendmentByName = new Map(
        (amendment ?? []).map((criterion) => [
            criterion.criterionName,
            criterion,
        ]),
    );

    const added = [...amendmentByName.values()]
        .filter((criterion) => !originalByName.has(criterion.criterionName))
        .map((criterion) => toAwardCriterionChange(criterion, locale));
    const removed = [...originalByName.values()]
        .filter((criterion) => !amendmentByName.has(criterion.criterionName))
        .map((criterion) => toAwardCriterionChange(criterion, locale));
    const weightChanged: AwardCriterionWeightChange[] = [];

    for (const [name, originalCriterion] of originalByName) {
        const amendmentCriterion = amendmentByName.get(name);

        if (
            amendmentCriterion &&
            amendmentCriterion.relativeWeight !==
                originalCriterion.relativeWeight
        ) {
            weightChanged.push({
                criterionName: name,
                oldWeight: formatDecimal(
                    originalCriterion.relativeWeight,
                    locale,
                ),
                newWeight: formatDecimal(
                    amendmentCriterion.relativeWeight,
                    locale,
                ),
            });
        }
    }

    return { added, removed, weightChanged };
}

function toAwardCriterionChange(
    criterion: AwardCriterion,
    locale: CultureType,
): AwardCriterionChange {
    return {
        criterionName: criterion.criterionName,
        relativeWeight: formatDecimal(criterion.relativeWeight, locale),
    };
}
