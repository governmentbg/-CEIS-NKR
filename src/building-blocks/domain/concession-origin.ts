// Where a concession came from. The law alone no longer says it: a ЗК
// concession is either born from a completed procedure or created directly
// under Приложение № 4 към чл. 26 ЗК, and an amendment row carries no
// procedureId in either case. Persisted and copied onto every amendment, so
// routing is a pure function of the row. See
// docs/adr/0023-zk-annex4-exception-concessions.md.
//
// LEGACY_PROCEDURE is a ЗК concession the previous registry recorded as awarded
// after a procedure it does not hold, so it carries no procedureId yet is not
// an Приложение № 4 exception. Only the legacy migration sets it, and every
// rule treats it as PROCEDURE
// (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
export const ConcessionOrigin = {
    Procedure: "PROCEDURE",
    Annex4Exception: "ANNEX_4_EXCEPTION",
    SpecialLaw: "SPECIAL_LAW",
    LegacyProcedure: "LEGACY_PROCEDURE",
} as const;

export type ConcessionOrigin =
    (typeof ConcessionOrigin)[keyof typeof ConcessionOrigin];
