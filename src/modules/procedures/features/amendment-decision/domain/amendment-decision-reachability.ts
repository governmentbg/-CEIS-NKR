// Applying an amendment moves its decision onto the original procedure, so an
// amendment's decision list mixes the original's applied history with the one
// the amendment is still preparing. Both are linked under the procedure being
// viewed, so a decision is reachable from the procedure that owns it and from
// that procedure's amendment.
export function isAmendmentDecisionReachableFromProcedure({
    decisionOwnerProcedureId,
    viewedProcedureId,
    viewedProcedureAmendmentOfProcedureId,
}: {
    readonly decisionOwnerProcedureId: string;
    readonly viewedProcedureId: string;
    readonly viewedProcedureAmendmentOfProcedureId: string | null;
}): boolean {
    return (
        decisionOwnerProcedureId === viewedProcedureId ||
        decisionOwnerProcedureId === viewedProcedureAmendmentOfProcedureId
    );
}
