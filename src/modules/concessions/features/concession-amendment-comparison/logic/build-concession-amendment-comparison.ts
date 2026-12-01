import type { Translator } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { diffConcessionBasicData } from "./basic-data-diff";
import type { ConcessionAmendmentComparisonData } from "./concession-amendment-comparison-data";
import type { ConcessionAmendmentComparisonView } from "./concession-amendment-comparison-view";
import { diffConcessionDocuments } from "./documents-diff";

export function buildConcessionAmendmentComparison(
    data: ConcessionAmendmentComparisonData,
    locale: CultureType,
    translate: Translator,
    generatedAt: Date,
): ConcessionAmendmentComparisonView {
    const basicDataDiff = diffConcessionBasicData({
        original: data.originalBasicData,
        amendment: data.amendmentBasicData,
        locale,
        translate,
    });

    const documentsDiff = diffConcessionDocuments({
        original: data.originalDocuments,
        amendment: data.amendmentDocuments,
        translate,
    });

    return {
        header: data.header,
        generatedAt,
        basicData: {
            hasChanges: basicDataDiff.hasChanges,
            fieldDiffs: basicDataDiff.fieldDiffs,
            listDiffs: basicDataDiff.listDiffs,
        },
        documents: {
            hasChanges: documentsDiff.hasChanges,
            typeGroups: documentsDiff.typeGroups,
        },
    };
}
