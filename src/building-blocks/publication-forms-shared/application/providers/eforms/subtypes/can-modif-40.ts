import { TedPublicationFormKey } from "../../../../domain/ted-form-keys";
import { canModif40Bindings } from "../bindings/can-modif-40.bindings";
import { buildCan32ConcedentOrganizationValues } from "../seeds/can-32.seed";
import {
    buildCanModif40InitialAnswers,
    buildCanModif40ReadOnlyNodeKeys,
} from "../seeds/can-modif-40.seed";
import { canModif40StructuralInstanceCounts } from "./can-modif-40.rows";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";

// Subtype 40 — the concessions directive's contract-modification notice, which
// announces a change to a concession already in force. Directive 2014/23/EU
// Article 43(1) orders an Official Journal notice for two of the grounds it
// permits — points (b) and (c), transposed as чл. 138 and чл. 139 ЗК — so this
// is the notice a ЗК concession above the European threshold publishes when its
// amendment rests on one of them (docs/adr/0013-concession-amendment-publication-
// forms.md).
//
// Fixed by the SDK subtype-40 definition: legalBasis 32014L0023, type can-modif,
// formType cont-modif, subTypeId 40. Subtypes 38 and 39 are the same notice under
// directives 2014/24 and 2014/25 and are not this register's.
//
// `documentType: CAN` makes the UBL root ContractAwardNotice, the same root the
// concession award notice serializes into. The header constants are
// hand-declared rather than derived for the reason subtype 32 gives:
// `notice-types/40.json` marks BT-02, BT-03 and OPP-070 read-only but declares no
// preset values for them, so deriving them would mean inferring the exact values
// TED reads to select a notice type — where a wrong guess is an outright
// submission failure.
export const canModif40Subtype: EformsSubtypeDescriptor = {
    formKey: TedPublicationFormKey.ConcessionAmendmentNotice,
    noticeId: "40",
    title: "Contract modification notice (eForms subtype 40)",
    ublRootElement: "ContractAwardNotice",
    noticeHeader: {
        "BT-01-notice": "32014L0023",
        "BT-02-notice": "can-modif",
        "BT-03-notice": "cont-modif",
        "OPP-070-notice": "40",
    },
    structuralInstanceCounts: canModif40StructuralInstanceCounts,
    bindings: canModif40Bindings,
    buildInitialAnswers: buildCanModif40InitialAnswers,
    buildReadOnlyNodeKeys: buildCanModif40ReadOnlyNodeKeys,
    // The concedent block is the award notice's: the same organisation profile
    // fills the same nodes at the same paths.
    buildConcedentOrganizationValues: buildCan32ConcedentOrganizationValues,
};
