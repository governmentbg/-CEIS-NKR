import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { ManagementCard } from "@/components/common/management-card";
import type { ProcedureDeferredStateGazetteIssue } from "../application/get-procedure-deferred-state-gazette-issues/get-procedure-deferred-state-gazette-issues";
import { RecordProcedureStateGazetteIssueForm } from "./record-procedure-state-gazette-issue-form";

const stateGazette = str.procedures.publication.stateGazette;

export function ProcedureDeferredStateGazetteIssues({
    issues,
    t,
}: {
    readonly issues: readonly ProcedureDeferredStateGazetteIssue[];
    readonly t: Translator;
}) {
    if (issues.length === 0) {
        return null;
    }

    return (
        <div className="grid gap-4">
            {issues.map((issue) => (
                <ManagementCard
                    description={t(
                        issue.isCorrigendum
                            ? stateGazette.deferredAmendmentDescription
                            : stateGazette.deferredDescription,
                        { date: formatDate(issue.deferredAt) },
                    )}
                    emphasis="executable"
                    key={issue.procedurePublicationId}
                    title={deferredIssueTitle(issue, t)}
                >
                    <RecordProcedureStateGazetteIssueForm
                        procedurePublicationId={issue.procedurePublicationId}
                    />
                </ManagementCard>
            ))}
        </div>
    );
}

function deferredIssueTitle(
    issue: ProcedureDeferredStateGazetteIssue,
    t: Translator,
): string {
    if (issue.publicationNumber === null) {
        return t(stateGazette.deferredTitle);
    }

    return t(stateGazette.deferredTitleWithNumber, {
        publicationNumber: issue.publicationNumber,
    });
}
