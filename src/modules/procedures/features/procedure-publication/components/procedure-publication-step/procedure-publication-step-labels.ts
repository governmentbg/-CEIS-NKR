import type { PublicationStepLabels } from "@/components/common/publication-step";
import { basicDataFieldLabels } from "../../../procedure/components/procedure-basic-data/procedure-basic-data-labels";
import { findProcedureDocumentTypeLabel } from "../../../procedure-documents";

export const procedurePublicationStepLabels: PublicationStepLabels = {
    basicDataFieldLabels,
    findDocumentTypeLabel: findProcedureDocumentTypeLabel,
};
