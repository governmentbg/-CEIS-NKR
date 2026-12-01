import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { Button } from "@/components/ui/button";
import type { PublicConcessionPublication } from "../infrastructure/models/public-concession-detail-read-models";
import { publicationKindKeywords } from "./public-concession-detail-labels";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";
import { buildConcessionPublicationDocumentDownloadHref } from "./public-concession-download-links";

/**
 * The State Gazette issue that carried the notice, as the officer reported it.
 * Unlike the procedure side, both parts are columns on the publication, so the
 * registry file names the issue instead of leaving the reader to look it up.
 * Either part can be missing, and a bare date would otherwise read as the issue
 * number, so each combination gets its own phrasing rather than being joined.
 */
function stateGazetteIssueText(
    publication: PublicConcessionPublication,
    t: Translator,
): string | null {
    const labels = str.concessions.publicDetail.publications;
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

function PublicationsTable({
    publications,
    t,
}: {
    readonly publications: readonly PublicConcessionPublication[];
    readonly t: Translator;
}) {
    const labels = str.concessions.publicDetail.publications;

    return (
        <NkrTable
            headers={[
                { key: "document", keyword: labels.document, width: 40 },
                { key: "publishedAt", keyword: labels.publishedAt, width: 20 },
                {
                    key: "stateGazetteIssue",
                    keyword: labels.stateGazetteIssue,
                    width: 20,
                },
                {
                    align: "right",
                    key: "download",
                    keyword: labels.download,
                    width: 20,
                },
            ]}
        >
            {publications.map((publication) => (
                <NkrTableRow key={publication.id}>
                    <NkrTableCell>
                        {t(publicationKindKeywords[publication.kind])}
                    </NkrTableCell>
                    <NkrTableCell>
                        {formatDate(publication.publishedAt)}
                    </NkrTableCell>
                    <NkrTableCell>
                        {stateGazetteIssueText(publication, t) ?? "—"}
                    </NkrTableCell>
                    {/* The document is generated after the notice publishes, so
                        a freshly published notice is listed without one. */}
                    <NkrTableCell className="text-right">
                        {publication.hasDocument ? (
                            <Button
                                emphasis="tertiary"
                                nativeButton={false}
                                render={
                                    <a
                                        href={buildConcessionPublicationDocumentDownloadHref(
                                            publication.id,
                                        )}
                                    >
                                        <IconDownload />
                                        {t(labels.download)}
                                    </a>
                                }
                                size="sm"
                            />
                        ) : (
                            "—"
                        )}
                    </NkrTableCell>
                </NkrTableRow>
            ))}
        </NkrTable>
    );
}

/**
 * The notices published for a concession: the award notice that announced it,
 * followed by an amendment notice per applied amendment. A ЗПБ/ЗВ lot's record
 * is an internal-only Формуляр the read model never lists, so an empty list
 * hides the section rather than render an empty table
 * (docs/adr/0014-zpb-zv-concession-lot-forms.md).
 */
export function PublicConcessionPublicationsSection({
    publications,
    t,
}: {
    readonly publications: readonly PublicConcessionPublication[];
    readonly t: Translator;
}) {
    const labels = str.concessions.publicDetail.publications;

    if (publications.length === 0) {
        return null;
    }

    return (
        <PublicConcessionDetailSection
            id="publications"
            title={t(labels.title)}
        >
            <PublicationsTable publications={publications} t={t} />
        </PublicConcessionDetailSection>
    );
}
