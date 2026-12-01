import { formatDate } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import type { ProcedureDocumentListItem } from "../infrastructure/procedure-document-read-only-repository";
import { ProcedureDocumentActionsMenu } from "./procedure-document-actions-menu";
import { ProcedureDocumentPrivateBadge } from "./procedure-document-private-badge";

export async function ProcedureDocumentCard({
    procedureId,
    document,
    canManage,
    canDelete,
}: {
    readonly procedureId: string;
    readonly document: ProcedureDocumentListItem;
    readonly canManage: boolean;
    readonly canDelete: boolean;
}) {
    const t = await getTranslator();
    const activeVersion = document.versions.find((version) => version.isActive);
    const versionCount = document.versions.length;

    return (
        <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-2">
            <div className="grid min-w-0 gap-1">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="min-w-0 wrap-break-word font-medium text-foreground text-sm">
                        {document.description}
                    </span>
                    {!document.isPublic && <ProcedureDocumentPrivateBadge />}
                </div>
                <div className="flex min-w-0 items-center gap-2 text-muted-foreground text-xs">
                    <FileTypeIcon
                        className="size-5"
                        fileName={activeVersion?.documentName ?? ""}
                    />
                    <span className="min-w-0 truncate">
                        {activeVersion?.documentName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">
                        {formatDate(document.updatedAt)}
                    </span>
                    {versionCount > 1 && (
                        <>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">
                                {versionCount}{" "}
                                {t(str.procedures.documents.versionCount)}
                            </span>
                        </>
                    )}
                </div>
            </div>
            <ProcedureDocumentActionsMenu
                canDelete={canDelete}
                canManage={canManage}
                document={document}
                procedureId={procedureId}
            />
        </div>
    );
}
