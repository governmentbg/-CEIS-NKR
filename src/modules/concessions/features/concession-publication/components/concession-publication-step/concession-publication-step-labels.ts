import type { PublicationStepLabels } from "@/components/common/publication-step";
// Imported by file path rather than the concession feature's barrel: that
// feature already depends on this one, so routing the labels through its index
// would make the feature dependency graph cyclic.
import { basicDataFieldLabels } from "../../../concession/components/concession-basic-data/concession-basic-data-labels";
import { findConcessionDocumentTypeLabel } from "../../../concession-documents";

export const concessionPublicationStepLabels: PublicationStepLabels = {
    basicDataFieldLabels,
    findDocumentTypeLabel: findConcessionDocumentTypeLabel,
};
