import { TedPublicationFormKey } from "../../../../domain/ted-form-keys";
import { can32Bindings } from "../bindings/can-32.bindings";
import {
    buildCan32ConcedentOrganizationValues,
    buildCan32InitialAnswers,
    buildCan32ReadOnlyNodeKeys,
} from "../seeds/can-32.seed";
import { can32StructuralInstanceCounts } from "./can-32.rows";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";

// Subtype 32 — «Обявление за възложена концесия», the award counterpart of the
// subtype 19 concession notice, published by a ЗК concession above the European
// threshold. TED's own migration mapping pairs legacy standard form F24 with
// subtype 19 and F25 with subtype 32.
//
// The header constants are hand-declared rather than derived from the vendored
// metadata: `notice-types/32.json` marks BT-02, BT-03 and OPP-070 read-only but
// declares no preset values for them, so deriving them would mean inferring the
// exact values TED reads to select a notice type — and a wrong guess is an
// outright submission failure. BT-01 is constrained per subtype by its own
// legal-basis codelist (`legal-basis-32` admits `32014L0023` and `other`), so
// this is the only pairing the notice can carry.
export const can32Subtype: EformsSubtypeDescriptor = {
    formKey: TedPublicationFormKey.ConcessionAwardNotice,
    noticeId: "32",
    title: "Concession award notice (eForms subtype 32)",
    ublRootElement: "ContractAwardNotice",
    noticeHeader: {
        "BT-01-notice": "32014L0023",
        "BT-02-notice": "can-standard",
        "BT-03-notice": "result",
        "OPP-070-notice": "32",
    },
    structuralInstanceCounts: can32StructuralInstanceCounts,
    bindings: can32Bindings,
    buildInitialAnswers: buildCan32InitialAnswers,
    buildReadOnlyNodeKeys: buildCan32ReadOnlyNodeKeys,
    buildConcedentOrganizationValues: buildCan32ConcedentOrganizationValues,
};
