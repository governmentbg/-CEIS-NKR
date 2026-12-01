"use client";

import { IconDownload } from "@tabler/icons-react";

import { formatDateTime } from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ConcessionDocumentVersionItem } from "../infrastructure/concession-document-read-only-repository";
import { ConcessionDocumentPrivateBadge } from "./concession-document-private-badge";

export function ConcessionDocumentVersionsDialog({
    open,
    onOpenChangeAction,
    versions,
    onDownloadAction,
    isDownloadPending,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly versions: readonly ConcessionDocumentVersionItem[];
    readonly onDownloadAction: (entryId: string) => void;
    readonly isDownloadPending: boolean;
}) {
    const t = useTranslator();

    return (
        <NkrDialog
            cancel={{ show: false }}
            className="sm:max-w-lg"
            confirm={{ show: false }}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.concessions.documents.versions.title}
        >
            <ul className="grid gap-3">
                {versions.map((version) => (
                    <li
                        className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 last:border-b-0"
                        key={version.entryId}
                    >
                        <div className="grid min-w-0 gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                    variant={
                                        version.isActive ? "success" : "outline"
                                    }
                                >
                                    {t(
                                        version.isActive
                                            ? str.concessions.documents.versions
                                                  .active
                                            : str.concessions.documents.versions
                                                  .archived,
                                    )}
                                </Badge>
                                {!version.isPublic && (
                                    <ConcessionDocumentPrivateBadge />
                                )}
                            </div>
                            <div className="flex min-w-0 items-center gap-2">
                                <FileTypeIcon fileName={version.documentName} />
                                <span className="min-w-0 truncate text-sm text-blue-900">
                                    {version.documentName}
                                </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                                {t(
                                    str.concessions.documents.versions
                                        .uploadedAt,
                                )}
                                : {formatDateTime(version.createdAt)}
                            </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                            <Button
                                color="blue"
                                disabled={isDownloadPending}
                                emphasis="tertiary"
                                onClick={() =>
                                    onDownloadAction(version.entryId)
                                }
                                size="sm"
                                type="button"
                            >
                                <IconDownload />
                                {t(str.concessions.documents.download.trigger)}
                            </Button>
                        </div>
                    </li>
                ))}
            </ul>
        </NkrDialog>
    );
}
