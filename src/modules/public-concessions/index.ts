import "server-only";

// A read-model module (docs/modular-monolith.md, "Read-Model Modules"): it
// serves the anonymous public register of concessions and the public page of a
// single concession, and is read-only end to end — no write repositories, Server
// Actions, mutations, domain entities or domain events.
//
// It is one of the modules allowed to query tables other modules own. A register
// row is a concession, the concedent that granted it and the procedure it came
// from; a concession's public page adds the notices published for it and its
// public documents. Composing either through module contracts cost a round trip
// per module, so each is selected in one query here instead. The price is that a
// column another module renames breaks this module, which is why its integration
// tests are mandatory.
//
// Reading those tables is as far as the exception goes: minting a download URL
// is an authorization decision, so the public download endpoints call use cases
// in the module that owns the documents instead of living here. The register's
// own Excel/CSV export is different: it re-renders rows the register already
// shows anonymously, with no stored document and no access decision, so it
// stays a query-and-render pair inside this module like the rest of it.
//
// Nothing may import this module: it is a projection of other modules' data and
// belongs at the edge, consumed by `src/app` only.
export { PublicConcessionDetail } from "./features/concession-detail";
export {
    exportPublicConcessionsRegisterToCsv,
    exportPublicConcessionsRegisterToExcel,
    type PublicConcessionFilterCriteria,
    PublicConcessionSearchPanel,
    PublicConcessionsRegister,
    parsePublicConcessionFilters,
} from "./features/concession-register";
