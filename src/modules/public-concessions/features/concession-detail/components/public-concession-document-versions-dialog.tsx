"use client";

import { IconDownload, IconHistory } from "@tabler/icons-react";
import { useState } from "react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PublicConcessionDocumentVersion } from "../infrastructure/models/public-concession-detail-read-models";
import { buildConcessionDocumentDownloadHref } from "./public-concession-download-links";

/**
 * The published history of one document. Downloads are plain links to the public
 * download route, so the dialog needs no Server Action — which this module may
 * not have in any case, being a read-only projection.
 */
export function PublicConcessionDocumentVersionsDialog({
    concessionDocumentId,
    versions,
}: {
    readonly concessionDocumentId: string;
    readonly versions: readonly PublicConcessionDocumentVersion[];
}) {
    const t = useTranslator();
    const [isOpen, setIsOpen] = useState(false);
    const labels = str.concessions.publicDetail.documents;

    return (
        <>
            <Button
                emphasis="tertiary"
                onClick={() => setIsOpen(true)}
                size="sm"
                type="button"
            >
                <IconHistory />
                {t(labels.versions.viewAll)} ({versions.length})
            </Button>
            <NkrDialog
                cancel={{ show: false }}
                className="sm:max-w-lg"
                confirm={{ show: false }}
                onOpenChangeAction={setIsOpen}
                open={isOpen}
                title={labels.versions.title}
            >
                <ul className="grid gap-3">
                    {versions.map((version) => (
                        <li
                            className="flex items-start justify-between gap-4 border-slate-200 border-b pb-3 last:border-b-0"
                            key={version.entryId}
                        >
                            <div className="grid min-w-0 gap-1">
                                <Badge
                                    variant={
                                        version.isCurrent
                                            ? "success"
                                            : "outline"
                                    }
                                >
                                    {t(
                                        version.isCurrent
                                            ? labels.versions.current
                                            : labels.versions.previous,
                                    )}
                                </Badge>
                                <div className="flex min-w-0 items-center gap-2">
                                    <FileTypeIcon
                                        fileName={version.documentName}
                                    />
                                    <span className="min-w-0 truncate text-blue-900 text-sm">
                                        {version.documentName}
                                    </span>
                                </div>
                                <span className="text-muted-foreground text-xs">
                                    {t(labels.publishedAt)}:{" "}
                                    {formatDate(version.publishedAt)}
                                </span>
                            </div>
                            <Button
                                emphasis="tertiary"
                                nativeButton={false}
                                render={
                                    <a
                                        href={buildConcessionDocumentDownloadHref(
                                            concessionDocumentId,
                                            version.entryId,
                                        )}
                                    >
                                        <IconDownload />
                                        {t(labels.download)}
                                    </a>
                                }
                                size="sm"
                            />
                        </li>
                    ))}
                </ul>
            </NkrDialog>
        </>
    );
}
