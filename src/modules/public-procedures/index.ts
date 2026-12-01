import "server-only";

// A read-model module (docs/modular-monolith.md, "Read-Model Modules"): it
// serves the anonymous public register and the public page of a single
// procedure, and is read-only end to end — no write repositories, Server
// Actions, mutations, domain entities or domain events.
//
// It is the one module allowed to query tables other modules own. A register row
// is a procedure, the concedent that opened it and the concession it produced; a
// procedure's public page adds its published notices, its signed decisions and
// its public documents. Composing either through module contracts cost a round
// trip per module, so each is selected in one query here instead. The price is
// that a column another module renames breaks this module, which is why its
// integration tests are mandatory.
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
export { PublicProcedureDetail } from "./features/procedure-detail";
export {
    exportPublicProceduresRegisterToCsv,
    exportPublicProceduresRegisterToExcel,
    type PublicProcedureFilterCriteria,
    PublicProcedureSearchPanel,
    PublicProceduresRegister,
    parsePublicProcedureFilters,
} from "./features/procedure-register";
