import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { Button } from "@/components/ui/button";
import { PublicProcedurePublicationDocumentVariant } from "../domain/public-procedure-detail-query";
import type { PublicProcedurePublication } from "../infrastructure/models/public-procedure-detail-read-models";
import { publicationKeyword } from "./public-procedure-detail-labels";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";
import { buildPublicationDocumentDownloadHref } from "./public-procedure-download-links";

/**
 * The State Gazette issue that carried the notice, as the officer reported it.
 * Either part can be missing, and a bare date would otherwise read as the issue
 * number, so each combination gets its own phrasing rather than being joined.
 */
function stateGazetteIssueText(
    publication: PublicProcedurePublication,
    t: Translator,
): string | null {
    const labels = str.procedures.publicDetail.publications;
    const number = publication.stateGazetteIssueNumber;
    const date = publication.stateGazetteIssueDate
        ? formatDate(publication.stateGazetteIssueDate)
        : null;

    if (number !== null && date !== null) {
        return t(labels.stateGazetteIssueNumberAndDate, { number, date });
    }

    if (number !== null) {
        return t(labels.stateGazetteIssueNumberOnly, { number });
    }

    if (date !== null) {
        return t(labels.stateGazetteIssueDateOnly, { date });
    }

    return null;
}

function PublicationDownloadLink({
    procedurePublicationId,
    variant,
    label,
}: {
    readonly procedurePublicationId: string;
    readonly variant: PublicProcedurePublicationDocumentVariant;
    readonly label: string;
}) {
    return (
        <Button
            emphasis="tertiary"
            nativeButton={false}
            render={
                <a
                    href={buildPublicationDocumentDownloadHref(
                        procedurePublicationId,
                        variant,
                    )}
                >
                    <IconDownload />
                    {label}
                </a>
            }
            size="sm"
        />
    );
}

// A below-threshold corrigendum is one publication with two documents: its
// correction notice and the consolidated notice it produces
// (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
function PublicationDownloads({
    publication,
    t,
}: {
    readonly publication: PublicProcedurePublication;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.publications;

    if (!publication.hasDocument && !publication.hasConsolidatedDocument) {
        return "—";
    }

    return (
        <div className="flex flex-col items-end gap-1">
            {publication.hasDocument && (
                <PublicationDownloadLink
                    label={t(labels.download)}
                    procedurePublicationId={publication.id}
                    variant={PublicProcedurePublicationDocumentVariant.Notice}
                />
            )}
            {publication.hasConsolidatedDocument && (
                <PublicationDownloadLink
                    label={t(labels.downloadConsolidatedVersion)}
                    procedurePublicationId={publication.id}
                    variant={
                        PublicProcedurePublicationDocumentVariant.Consolidated
                    }
                />
            )}
        </div>
    );
}

function PublicationsTable({
    publications,
    showStateGazetteIssue,
    t,
}: {
    readonly publications: readonly PublicProcedurePublication[];
    readonly showStateGazetteIssue: boolean;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.publications;

    return (
        <NkrTable
            headers={[
                {
                    key: "document",
                    keyword: labels.document,
                    width: showStateGazetteIssue ? 40 : 55,
                },
                {
                    key: "publishedAt",
                    keyword: labels.publishedAt,
                    width: showStateGazetteIssue ? 20 : 25,
                },
                ...(showStateGazetteIssue
                    ? [
                          {
                              key: "stateGazetteIssue",
                              keyword: labels.stateGazetteIssue,
                              width: 20,
                          },
                      ]
                    : []),
                {
                    align: "right" as const,
                    key: "download",
                    keyword: labels.download,
                    width: 20,
                },
            ]}
        >
            {publications.map((publication) => (
                <NkrTableRow key={publication.id}>
                    <NkrTableCell>
                        {t(publicationKeyword(publication))}
                    </NkrTableCell>
                    <NkrTableCell>
                        {formatDate(publication.publishedAt)}
                    </NkrTableCell>
                    {showStateGazetteIssue && (
                        <NkrTableCell>
                            {stateGazetteIssueText(publication, t) ?? "—"}
                        </NkrTableCell>
                    )}
                    {/* The document is generated after the notice publishes, so
                        a freshly published notice is listed without one. */}
                    <NkrTableCell className="text-right">
                        <PublicationDownloads publication={publication} t={t} />
                    </NkrTableCell>
                </NkrTableRow>
            ))}
        </NkrTable>
    );
}

/**
 * The notices published for a procedure, with the State Gazette issue the
 * concedent's officer confirmed listed against the notice it carried.
 *
 * Only a procedure below the European threshold publishes to the State Gazette:
 * above it the notice goes to TED instead, and the gazette issue exists on no
 * form but the national one, so that column is dropped there rather than shown
 * empty.
 */
export function PublicProcedurePublicationsSection({
    publications,
    publishesToStateGazette,
    t,
}: {
    readonly publications: readonly PublicProcedurePublication[];
    readonly publishesToStateGazette: boolean;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.publications;

    return (
        <PublicProcedureDetailSection id="publications" title={t(labels.title)}>
            {publications.length === 0 ? (
                <NkrMessage description={labels.empty} />
            ) : (
                <PublicationsTable
                    publications={publications}
                    showStateGazetteIssue={publishesToStateGazette}
                    t={t}
                />
            )}
        </PublicProcedureDetailSection>
    );
}
