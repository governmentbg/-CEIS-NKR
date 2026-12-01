"use client";

import { formatDate } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    isPublicationFormEditable,
    type PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared/domain";
import { PublicationCard } from "@/components/publication-forms";
import type { ConcessionPublicationKind } from "../domain/concession-publication-kind";
import { ConcessionPublicationActionsMenu } from "./concession-publication-actions-menu";
import { ConcessionPublicationExportButton } from "./concession-publication-export-button";

export interface ConcessionPublicationCardProps {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly kind: ConcessionPublicationKind;
    readonly formTitleKeyword: Keyword;
    // Null when the form behind the publication is unknown to every provider,
    // in which case the card has nothing to open and no status to show.
    readonly status: PublicationFormStatus | null;
    readonly statusKeyword: Keyword | null;
    readonly href: string | null;
    // A ЗПБ/ЗВ lot rides an internal-only Формуляр that is finalized rather
    // than published, so every wording on the card switches with it
    // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    readonly isLotForm: boolean;
    // A ЗПБ/ЗВ concession announces nothing, so even its amendment rows are
    // Формуляри (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    readonly isLotFormConcession: boolean;
    readonly isDeletable: boolean;
    readonly publishedAt: Date | null;
    readonly correctedPublicationPublishedAt: Date | null;
    readonly stateGazetteIssue: {
        readonly issueNumber: string;
        readonly issueDate: Date;
    } | null;
    readonly publicationNumber: string | null;
    readonly isMigrated: boolean;
    readonly hasDocument: boolean;
}

function PublicationActions({
    concessionId,
    concessionPublicationId,
    kind,
    href,
    isDeletable,
    isEditable,
    isLotForm,
    isLotFormConcession,
    isMigrated,
    hasDocument,
}: {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly kind: ConcessionPublicationKind;
    readonly href: string | null;
    readonly isDeletable: boolean;
    readonly isEditable: boolean;
    readonly isLotForm: boolean;
    readonly isLotFormConcession: boolean;
    readonly isMigrated: boolean;
    readonly hasDocument: boolean;
}) {
    const t = useTranslator();

    if (isMigrated && hasDocument) {
        return (
            <ConcessionPublicationExportButton
                concessionPublicationId={concessionPublicationId}
            />
        );
    }

    if (isMigrated) {
        return (
            <span className="text-muted-foreground text-sm">
                {t(str.common.migratedRecord.noData)}
            </span>
        );
    }

    return (
        <ConcessionPublicationActionsMenu
            concessionId={concessionId}
            concessionPublicationId={concessionPublicationId}
            href={href}
            isDeletable={isDeletable}
            isEditable={isEditable}
            isLotForm={isLotForm}
            isLotFormConcession={isLotFormConcession}
            kind={kind}
        />
    );
}

// One publication of the concession: the shared card with the concession's own
// wording for its details and its actions menu. The amendment notice *изменя*
// the publication it follows rather than correcting it.
export function ConcessionPublicationCard({
    concessionId,
    concessionPublicationId,
    kind,
    formTitleKeyword,
    status,
    statusKeyword,
    href,
    isLotForm,
    isLotFormConcession,
    isDeletable,
    publishedAt,
    correctedPublicationPublishedAt,
    stateGazetteIssue,
    publicationNumber,
    isMigrated,
    hasDocument,
}: ConcessionPublicationCardProps) {
    const t = useTranslator();
    const detailCopy = isLotForm
        ? {
              publishedAt: str.concessions.publication.lotForm.finalizedAt,
              amends: str.concessions.publication.lotForm.amendsForm,
          }
        : {
              publishedAt: str.concessions.publication.publishedAt,
              amends: str.concessions.publication.amendsPublication,
          };

    const details = [
        publishedAt !== null &&
            t(detailCopy.publishedAt, {
                publishedAt: formatDate(publishedAt),
            }),
        stateGazetteIssue !== null &&
            t(str.concessions.publication.stateGazette.issueSummary, {
                issueNumber: stateGazetteIssue.issueNumber,
                issueDate: formatDate(stateGazetteIssue.issueDate),
            }),
        correctedPublicationPublishedAt !== null &&
            t(detailCopy.amends, {
                publishedAt: formatDate(correctedPublicationPublishedAt),
            }),
        publicationNumber !== null &&
            t(str.concessions.publication.publicationNumber, {
                value: publicationNumber,
            }),
    ].filter((detail): detail is string => typeof detail === "string");

    return (
        <PublicationCard
            actions={
                status !== null && (
                    <PublicationActions
                        concessionId={concessionId}
                        concessionPublicationId={concessionPublicationId}
                        hasDocument={hasDocument}
                        kind={kind}
                        href={href}
                        isDeletable={isDeletable}
                        isEditable={isPublicationFormEditable(status)}
                        isLotForm={isLotForm}
                        isLotFormConcession={isLotFormConcession}
                        isMigrated={isMigrated}
                    />
                )
            }
            details={details}
            href={href}
            status={status}
            statusLabel={statusKeyword === null ? null : t(statusKeyword)}
            title={t(formTitleKeyword)}
        />
    );
}
