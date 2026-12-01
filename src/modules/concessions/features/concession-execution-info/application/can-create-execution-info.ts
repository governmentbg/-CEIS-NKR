import { ConcessionStatus } from "../../concession";

export interface CanCreateExecutionInfoInput {
    readonly status: ConcessionStatus;
    readonly isAmendment: boolean;
}

// A report is filed for a concession in force or one that has ended — a
// terminated concession still owes its final year, which Раздел VII exists to
// report — and never on an amendment working copy, which is not a concession
// but an edit of one (docs/adr/0026-concession-execution-info-forms.md).
// Checked by the create use case and by the navigation alike.
export function canCreateExecutionInfo({
    status,
    isAmendment,
}: CanCreateExecutionInfoInput): boolean {
    return (
        !isAmendment &&
        (status === ConcessionStatus.Open ||
            status === ConcessionStatus.Terminated)
    );
}
