"use client";

import { IconDownload, IconHistory } from "@tabler/icons-react";
import { useState } from "react";

import { formatDateTime } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// Each decision feature owns its own document-status type, so callers map their
// domain status to `isActive` instead of this shared component importing either
// feature's domain vocabulary.
type DecisionDocumentVersion = {
    readonly id: string;
    readonly isActive: boolean;
    readonly generatedAt: Date;
    readonly archivedAt: Date;
};

type DecisionVersionsDialogProps = {
    readonly titleKeyword: Keyword;
    readonly versions: ReadonlyArray<DecisionDocumentVersion>;
    readonly isPending: boolean;
    readonly onDownloadAction: (documentId: string) => void;
};

function DecisionVersionsDialog({
    titleKeyword,
    versions,
    isPending,
    onDownloadAction,
}: DecisionVersionsDialogProps) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                emphasis="tertiary"
                onClick={() => setOpen(true)}
                size="sm"
                type="button"
            >
                <IconHistory />
                {t(str.signedDocuments.versions.viewAll)} ({versions.length})
            </Button>
            <NkrDialog
                cancel={{ show: false }}
                className="sm:max-w-md"
                confirm={{ show: false }}
                onOpenChangeAction={setOpen}
                open={open}
                title={titleKeyword}
            >
                <ul className="grid gap-3">
                    {versions.map((version) => (
                        <li
                            className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 last:border-b-0"
                            key={version.id}
                        >
                            <div className="grid gap-1">
                                <Badge
                                    variant={
                                        version.isActive ? "success" : "outline"
                                    }
                                >
                                    {t(
                                        version.isActive
                                            ? str.signedDocuments.versions
                                                  .active
                                            : str.signedDocuments.versions
                                                  .archived,
                                    )}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                    {t(
                                        str.signedDocuments.versions
                                            .generatedAt,
                                    )}
                                    : {formatDateTime(version.generatedAt)}
                                </span>
                                {!version.isActive && (
                                    <span className="text-xs text-muted-foreground">
                                        {t(
                                            str.signedDocuments.versions
                                                .activeUntil,
                                        )}
                                        : {formatDateTime(version.archivedAt)}
                                    </span>
                                )}
                            </div>
                            <Button
                                color="blue"
                                disabled={isPending}
                                emphasis="tertiary"
                                onClick={() => onDownloadAction(version.id)}
                                size="sm"
                                type="button"
                            >
                                <IconDownload />
                                {t(str.signedDocuments.versions.download)}
                            </Button>
                        </li>
                    ))}
                </ul>
            </NkrDialog>
        </>
    );
}

export type { DecisionDocumentVersion, DecisionVersionsDialogProps };
export { DecisionVersionsDialog };
