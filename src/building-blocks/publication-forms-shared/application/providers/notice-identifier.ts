// The identifier a publisher registers a notice under, minted by the provider
// that publishes it: BT-701 on the eForms side, the whole of a Bulgarian
// notice's identity on the national one (docs/adr/0011-bulgarian-procedure-
// corrigendum.md). A later corrigendum references it, so both families mint the
// same shape.
//
// It is a version-4 UUID rather than the app-wide UUIDv7: TED's
// `ProcedureOrNoticeID` pattern accepts a classic RFC-4122 UUID (version 1-5)
// and rejects the version digit `7`. The national family is checked against no
// such pattern and reuses the shape anyway, so one register holds one
// notice-identifier shape.
export function createNoticeIdentifier(): string {
    return globalThis.crypto.randomUUID();
}
