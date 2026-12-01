import { TedPublicationFormKey } from "../../../../domain/ted-form-keys";
import { pinCfcSocial14Bindings } from "../bindings/pin-cfc-social-14.bindings";
import {
    buildPinCfcSocial14ConcedentOrganizationValues,
    buildPinCfcSocial14InitialAnswers,
    buildPinCfcSocial14ReadOnlyNodeKeys,
} from "../seeds/pin-cfc-social-14.seed";
import { cn19StructuralInstanceCounts } from "./cn-19.rows";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";

// Subtype 14 — the concessions directive's prior information notice used as a
// call for competition, the notice that opens a ЗК procedure above the European
// threshold for the social and other specific services of Приложение № 3
// (ЗК чл. 72, ал. 2, т. 2; Directive 2014/23/EU Art. 31(3)). Every other
// procedure above the threshold opens on subtype 19
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
//
// Fixed by the SDK subtype-14 definition: legalBasis 32014L0023, type
// pin-cfc-social, formType competition, subTypeId 14. Its UBL root is the third
// this register serializes into, after ContractNotice and ContractAwardNotice.
// The header constants are hand-declared rather than derived for the reason
// subtype 32 gives: the notice type marks BT-02, BT-03 and OPP-070 read-only but
// declares no preset values for them, and a wrong guess is an outright
// submission failure.
//
// The rows are subtype 19's: the same concedent and the same review body, at
// the same paths, so the bindings and the seed it derives from 19's keep
// targeting the rows they were written for.
export const pinCfcSocial14Subtype: EformsSubtypeDescriptor = {
    formKey: TedPublicationFormKey.PriorInformationNotice,
    noticeId: "14",
    title: "Prior information notice used as a call for competition (eForms subtype 14)",
    ublRootElement: "PriorInformationNotice",
    noticeHeader: {
        "BT-01-notice": "32014L0023",
        "BT-02-notice": "pin-cfc-social",
        "BT-03-notice": "competition",
        "OPP-070-notice": "14",
    },
    structuralInstanceCounts: cn19StructuralInstanceCounts,
    bindings: pinCfcSocial14Bindings,
    buildInitialAnswers: buildPinCfcSocial14InitialAnswers,
    buildReadOnlyNodeKeys: buildPinCfcSocial14ReadOnlyNodeKeys,
    buildConcedentOrganizationValues:
        buildPinCfcSocial14ConcedentOrganizationValues,
};
