import { TedPublicationFormKey } from "../../../../domain/ted-form-keys";
import { canSocial35Bindings } from "../bindings/can-social-35.bindings";
import {
    buildCanSocial35ConcedentOrganizationValues,
    buildCanSocial35InitialAnswers,
    buildCanSocial35ReadOnlyNodeKeys,
} from "../seeds/can-social-35.seed";
import { can32StructuralInstanceCounts } from "./can-32.rows";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";

// Subtype 35 — the concessions directive's light-regime award notice, the award
// counterpart of the subtype-14 prior information notice: published by a ЗК
// concession above the European threshold for the social and other specific
// services of Приложение № 3 (Directive 2014/23/EU Art. 32(2), Annex VIII).
// Every other concession above the threshold is awarded on subtype 32
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// Fixed by the SDK subtype-35 definition: legalBasis 32014L0023, type
// can-social, formType result, subTypeId 35. The header constants are
// hand-declared rather than derived for the reason subtype 32 gives: the notice
// type marks BT-02, BT-03 and OPP-070 read-only but declares no preset values
// for them, and a wrong guess is an outright submission failure.
//
// The rows, the bindings and the seed are subtype 32's: the two notices lay out
// the same entity trees at the same paths, and subtype 35 differs in rules
// rather than fields.
export const canSocial35Subtype: EformsSubtypeDescriptor = {
    formKey: TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
    noticeId: "35",
    title: "Concession award notice, light regime (eForms subtype 35)",
    ublRootElement: "ContractAwardNotice",
    noticeHeader: {
        "BT-01-notice": "32014L0023",
        "BT-02-notice": "can-social",
        "BT-03-notice": "result",
        "OPP-070-notice": "35",
    },
    structuralInstanceCounts: can32StructuralInstanceCounts,
    bindings: canSocial35Bindings,
    buildInitialAnswers: buildCanSocial35InitialAnswers,
    buildReadOnlyNodeKeys: buildCanSocial35ReadOnlyNodeKeys,
    buildConcedentOrganizationValues:
        buildCanSocial35ConcedentOrganizationValues,
};
