import { TedPublicationFormKey } from "../../../../domain/ted-form-keys";
import { cn19Bindings } from "../bindings/cn-19.bindings";
import {
    buildCn19ConcedentOrganizationValues,
    buildCn19InitialAnswers,
    buildCn19ReadOnlyNodeKeys,
} from "../seeds/cn-19.seed";
import { cn19StructuralInstanceCounts } from "./cn-19.rows";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";

// Subtype 19 — «Обявление за концесия», the notice a procedure publishes at
// opening. Fixed by the SDK subtype-19 definition: legalBasis 32014L0023, type
// cn-standard, formType competition, subTypeId 19.
export const cn19Subtype: EformsSubtypeDescriptor = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    noticeId: "19",
    title: "Concession notice (eForms subtype 19)",
    ublRootElement: "ContractNotice",
    noticeHeader: {
        "BT-01-notice": "32014L0023",
        "BT-02-notice": "cn-standard",
        "BT-03-notice": "competition",
        "OPP-070-notice": "19",
    },
    structuralInstanceCounts: cn19StructuralInstanceCounts,
    bindings: cn19Bindings,
    buildInitialAnswers: buildCn19InitialAnswers,
    buildReadOnlyNodeKeys: buildCn19ReadOnlyNodeKeys,
    buildConcedentOrganizationValues: buildCn19ConcedentOrganizationValues,
};
