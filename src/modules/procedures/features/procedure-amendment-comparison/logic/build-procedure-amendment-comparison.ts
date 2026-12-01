import type { Translator } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    diffPublicationFormAnswers,
    type PublicationFormAnswersDiff,
} from "@/building-blocks/publication-forms-shared";
import { diffProcedureBasicData } from "./basic-data-diff";
import { diffProcedureDocuments } from "./documents-diff";
import type { ProcedureAmendmentComparisonData } from "./procedure-amendment-comparison-data";
import type { ProcedureAmendmentComparisonView } from "./procedure-amendment-comparison-view";

const emptyPublicationFormDiff: PublicationFormAnswersDiff = { entries: [] };

export function buildProcedureAmendmentComparison(
    data: ProcedureAmendmentComparisonData,
    locale: CultureType,
    translate: Translator,
    generatedAt: Date,
): ProcedureAmendmentComparisonView {
    const basicDataDiff = diffProcedureBasicData({
        original: data.originalBasicData,
        amendment: data.amendmentBasicData,
        locale,
        translate,
    });

    const notStarted =
        data.originalPublicationAnswers === null ||
        data.amendmentPublicationAnswers === null ||
        data.publicationFormSchema === null;

    const publicationFormDiff: PublicationFormAnswersDiff = notStarted
        ? emptyPublicationFormDiff
        : diffPublicationFormAnswers({
              schema: data.publicationFormSchema,
              oldAnswers: data.originalPublicationAnswers,
              newAnswers: data.amendmentPublicationAnswers,
              locale,
              translate,
          });

    const documentsDiff = diffProcedureDocuments({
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
            awardCriteriaAdded: basicDataDiff.awardCriteria.added,
            awardCriteriaRemoved: basicDataDiff.awardCriteria.removed,
            awardCriteriaWeightChanged:
                basicDataDiff.awardCriteria.weightChanged,
            businessActivitiesAdded: basicDataDiff.businessActivities.added,
            businessActivitiesRemoved: basicDataDiff.businessActivities.removed,
            businessActivitiesChanged: basicDataDiff.businessActivities.changed,
        },
        publicationForm: {
            notStarted,
            hasChanges: publicationFormDiff.entries.length > 0,
            entries: publicationFormDiff.entries,
        },
        documents: {
            hasChanges: documentsDiff.hasChanges,
            typeGroups: documentsDiff.typeGroups,
        },
    };
}
