import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { ManagementCard } from "@/components/common/management-card";
import type { ConcessionDeferredStateGazetteIssue } from "../application/get-concession-deferred-state-gazette-issues/get-concession-deferred-state-gazette-issues";
import { RecordConcessionStateGazetteIssueForm } from "./record-concession-state-gazette-issue-form";

const stateGazette = str.concessions.publication.stateGazette;

export function ConcessionDeferredStateGazetteIssues({
    issues,
    t,
}: {
    readonly issues: readonly ConcessionDeferredStateGazetteIssue[];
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
                        issue.isAmendmentNotice
                            ? stateGazette.deferredAmendmentDescription
                            : stateGazette.deferredDescription,
                        { date: formatDate(issue.deferredAt) },
                    )}
                    emphasis="executable"
                    key={issue.concessionPublicationId}
                    title={deferredIssueTitle(issue, t)}
                >
                    <RecordConcessionStateGazetteIssueForm
                        concessionPublicationId={issue.concessionPublicationId}
                    />
                </ManagementCard>
            ))}
        </div>
    );
}

function deferredIssueTitle(
    issue: ConcessionDeferredStateGazetteIssue,
    t: Translator,
): string {
    if (issue.publicationNumber === null) {
        return t(stateGazette.deferredTitle);
    }

    return t(stateGazette.deferredTitleWithNumber, {
        publicationNumber: issue.publicationNumber,
    });
}
