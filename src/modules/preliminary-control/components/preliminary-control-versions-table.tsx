"use client";

import { IconDownload } from "@tabler/icons-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { formatDateTime } from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { tw } from "@/components/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { preliminaryControlPath } from "../application/preliminary-control-paths";
import { ProcedureBatchPreliminaryControlDocumentStatus } from "../domain/procedure-batch-preliminary-control-document-status";

export type PreliminaryControlVersionRow = {
    readonly id: string;
    readonly versionNumber: number;
    readonly status: ProcedureBatchPreliminaryControlDocumentStatus;
    readonly generatedAt: Date | null;
    readonly hasPdf: boolean;
};

export function PreliminaryControlVersionsTable({
    controlId,
    versions,
}: {
    readonly controlId: string;
    readonly versions: readonly PreliminaryControlVersionRow[];
}) {
    const t = useTranslator();
    const [isDownloading, startDownload] = useTransition();

    function download(versionId: string) {
        startDownload(async () => {
            const downloaded = await downloadFileFromUrl(
                `${preliminaryControlPath(controlId)}/documents/${versionId}/download`,
            );
            if (!downloaded) {
                toast.error(t(str.preliminaryControl.versions.downloadFailed));
            }
        });
    }

    return (
        <section className="grid gap-2">
            <h2 className="font-bold">
                {t(str.preliminaryControl.versions.title)}
            </h2>
            <NkrTable
                headers={[
                    {
                        key: "version",
                        keyword: str.preliminaryControl.versions.version,
                        width: 25,
                    },
                    {
                        key: "status",
                        keyword: str.preliminaryControl.versions.status,
                        width: 25,
                    },
                    {
                        key: "generatedAt",
                        keyword: str.preliminaryControl.versions.generatedAt,
                        width: 30,
                    },
                    {
                        key: "actions",
                        widthClassName: tw`w-36`,
                        align: "right" as const,
                    },
                ]}
            >
                {versions.map((version) => (
                    <NkrTableRow key={version.id}>
                        <NkrTableCell>
                            {t(str.preliminaryControl.versions.versionNumber, {
                                number: version.versionNumber,
                            })}
                        </NkrTableCell>
                        <NkrTableCell>
                            <VersionStatusBadge status={version.status} />
                        </NkrTableCell>
                        <NkrTableCell>
                            {version.generatedAt
                                ? formatDateTime(version.generatedAt)
                                : t(str.preliminaryControl.versions.draft)}
                        </NkrTableCell>
                        <NkrTableCell className="text-right">
                            {version.hasPdf && (
                                <Button
                                    color="blue"
                                    disabled={isDownloading}
                                    emphasis="tertiary"
                                    onClick={() => download(version.id)}
                                    size="sm"
                                    type="button"
                                >
                                    <IconDownload />
                                    {t(
                                        str.preliminaryControl.versions
                                            .download,
                                    )}
                                </Button>
                            )}
                        </NkrTableCell>
                    </NkrTableRow>
                ))}
            </NkrTable>
        </section>
    );
}

function VersionStatusBadge({
    status,
}: {
    readonly status: ProcedureBatchPreliminaryControlDocumentStatus;
}) {
    const t = useTranslator();

    if (status === ProcedureBatchPreliminaryControlDocumentStatus.Active) {
        return (
            <Badge variant="success">
                {t(str.preliminaryControl.versions.active)}
            </Badge>
        );
    }

    return (
        <Badge variant="muted">
            {t(str.preliminaryControl.versions.archived)}
        </Badge>
    );
}
