"use client";

import { IconDownload } from "@tabler/icons-react";

import { formatDateTime } from "@/building-blocks/application/format";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    type DecisionDocumentVersion,
    DecisionVersionsDialog,
} from "./decision-versions-dialog";

type DecisionVersionSectionProps = {
    readonly titleKeyword: Keyword;
    readonly versions: ReadonlyArray<DecisionDocumentVersion>;
    readonly isPending: boolean;
    readonly canGenerate?: boolean;
    /**
     * Hides the generate button entirely instead of disabling it. Use when the
     * decision can never generate again, so offering the action is misleading.
     */
    readonly hideGenerate?: boolean;
    readonly generateBlockedHint?: Keyword;
    readonly onGenerateAction: () => void;
    readonly onDownloadAction: (documentId: string) => void;
    readonly children?: React.ReactNode;
};

function DecisionVersionSection({
    titleKeyword,
    versions,
    isPending,
    canGenerate = true,
    hideGenerate = false,
    generateBlockedHint,
    onGenerateAction,
    onDownloadAction,
    children,
}: DecisionVersionSectionProps) {
    const t = useTranslator();
    const activeVersion = versions.find((version) => version.isActive);

    return (
        <section className="grid gap-4 border-b border-slate-200 pb-6 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-bold">{t(titleKeyword)}</h2>
                <div className="flex items-center gap-2">
                    {versions.length > 1 && (
                        <DecisionVersionsDialog
                            isPending={isPending}
                            onDownloadAction={onDownloadAction}
                            titleKeyword={titleKeyword}
                            versions={versions}
                        />
                    )}
                    {!hideGenerate && (
                        <Button
                            color="blue"
                            disabled={isPending || !canGenerate}
                            emphasis="secondary"
                            onClick={onGenerateAction}
                            size="sm"
                            type="button"
                        >
                            {t(str.signedDocuments.versions.generate)}
                        </Button>
                    )}
                </div>
            </div>

            {!hideGenerate && !canGenerate && generateBlockedHint && (
                <NkrMessage
                    description={generateBlockedHint}
                    variant="warning"
                />
            )}

            {activeVersion ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="grid gap-1">
                        <Badge variant="success">
                            {t(str.signedDocuments.versions.active)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                            {t(str.signedDocuments.versions.generatedAt)}:{" "}
                            {formatDateTime(activeVersion.generatedAt)}
                        </span>
                    </div>
                    <Button
                        color="blue"
                        disabled={isPending}
                        emphasis="tertiary"
                        onClick={() => onDownloadAction(activeVersion.id)}
                        size="sm"
                        type="button"
                    >
                        <IconDownload />
                        {t(str.signedDocuments.versions.download)}
                    </Button>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">
                    {t(str.signedDocuments.versions.empty)}
                </p>
            )}

            {children}
        </section>
    );
}

export type { DecisionDocumentVersion, DecisionVersionSectionProps };
export { DecisionVersionSection };
