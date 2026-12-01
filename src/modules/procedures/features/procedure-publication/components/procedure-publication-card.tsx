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
import { ProcedurePublicationActionsMenu } from "./procedure-publication-actions-menu";
import { ProcedurePublicationExportButton } from "./procedure-publication-export-button";

export interface ProcedurePublicationCardProps {
    readonly procedureId: string;
    readonly procedurePublicationId: string;
    readonly formTitleKeyword: Keyword;
    // Null when the form behind the publication is unknown to every provider,
    // in which case the card has nothing to open and no status to show.
    readonly status: PublicationFormStatus | null;
    readonly statusKeyword: Keyword | null;
    readonly href: string | null;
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
    readonly hasConsolidatedVersion: boolean;
}

function PublicationActions({
    procedureId,
    procedurePublicationId,
    href,
    isDeletable,
    isEditable,
    isMigrated,
    hasDocument,
    hasConsolidatedVersion,
}: {
    readonly procedureId: string;
    readonly procedurePublicationId: string;
    readonly href: string | null;
    readonly isDeletable: boolean;
    readonly isEditable: boolean;
    readonly isMigrated: boolean;
    readonly hasDocument: boolean;
    readonly hasConsolidatedVersion: boolean;
}) {
    const t = useTranslator();

    if (isMigrated && hasDocument && hasConsolidatedVersion) {
        return (
            <ProcedurePublicationActionsMenu
                hasConsolidatedVersion
                href={null}
                isDeletable={false}
                isEditable={false}
                procedureId={procedureId}
                procedurePublicationId={procedurePublicationId}
            />
        );
    }

    if (isMigrated && hasDocument) {
        return (
            <ProcedurePublicationExportButton
                procedurePublicationId={procedurePublicationId}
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
        <ProcedurePublicationActionsMenu
            hasConsolidatedVersion={hasConsolidatedVersion}
            href={href}
            isDeletable={isDeletable}
            isEditable={isEditable}
            procedureId={procedureId}
            procedurePublicationId={procedurePublicationId}
        />
    );
}

// One publication of the procedure: the shared card with the procedure's own
// wording for its details and its actions menu.
export function ProcedurePublicationCard({
    procedureId,
    procedurePublicationId,
    formTitleKeyword,
    status,
    statusKeyword,
    href,
    isDeletable,
    publishedAt,
    correctedPublicationPublishedAt,
    stateGazetteIssue,
    publicationNumber,
    isMigrated,
    hasDocument,
    hasConsolidatedVersion,
}: ProcedurePublicationCardProps) {
    const t = useTranslator();

    const details = [
        publishedAt !== null &&
            t(str.procedures.publication.publishedAt, {
                publishedAt: formatDate(publishedAt),
            }),
        stateGazetteIssue !== null &&
            t(str.procedures.publication.stateGazette.issueSummary, {
                issueNumber: stateGazetteIssue.issueNumber,
                issueDate: formatDate(stateGazetteIssue.issueDate),
            }),
        correctedPublicationPublishedAt !== null &&
            t(str.procedures.publication.correctsPublication, {
                publishedAt: formatDate(correctedPublicationPublishedAt),
            }),
        publicationNumber !== null &&
            t(str.procedures.publication.publicationNumber, {
                value: publicationNumber,
            }),
    ].filter((detail): detail is string => typeof detail === "string");

    return (
        <PublicationCard
            actions={
                status !== null && (
                    <PublicationActions
                        hasConsolidatedVersion={hasConsolidatedVersion}
                        hasDocument={hasDocument}
                        href={href}
                        isDeletable={isDeletable}
                        isEditable={isPublicationFormEditable(status)}
                        isMigrated={isMigrated}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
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
