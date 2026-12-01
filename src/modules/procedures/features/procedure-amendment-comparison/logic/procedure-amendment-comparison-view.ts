import type { PublicationFormDiffEntry } from "@/building-blocks/publication-forms-shared";
import type { ProcedureBusinessActivity } from "../../procedure/domain/procedure";
import type {
    AwardCriterionChange,
    AwardCriterionWeightChange,
} from "./award-criteria-diff";
import type { BasicDataFieldDiff, BasicDataListDiff } from "./basic-data-diff";
import type { BusinessActivityChange } from "./business-activities-diff";
import type { DocumentTypeGroupDiff } from "./documents-diff";
import type { ProcedureAmendmentComparisonHeaderData } from "./procedure-amendment-comparison-data";

export interface ProcedureAmendmentComparisonView {
    readonly header: ProcedureAmendmentComparisonHeaderData;
    readonly generatedAt: Date;
    readonly basicData: {
        readonly hasChanges: boolean;
        readonly fieldDiffs: readonly BasicDataFieldDiff[];
        readonly listDiffs: readonly BasicDataListDiff[];
        readonly awardCriteriaAdded: readonly AwardCriterionChange[];
        readonly awardCriteriaRemoved: readonly AwardCriterionChange[];
        readonly awardCriteriaWeightChanged: readonly AwardCriterionWeightChange[];
        readonly businessActivitiesAdded: readonly ProcedureBusinessActivity[];
        readonly businessActivitiesRemoved: readonly ProcedureBusinessActivity[];
        readonly businessActivitiesChanged: readonly BusinessActivityChange[];
    };
    readonly publicationForm: {
        readonly notStarted: boolean;
        readonly hasChanges: boolean;
        readonly entries: readonly PublicationFormDiffEntry[];
    };
    readonly documents: {
        readonly hasChanges: boolean;
        readonly typeGroups: readonly DocumentTypeGroupDiff[];
    };
}
