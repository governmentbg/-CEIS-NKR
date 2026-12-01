"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { usePublicationFormExport } from "@/components/publication-forms";
import { deleteConcessionExecutionInfoAction } from "../application/delete-concession-execution-info/delete-concession-execution-info.action";
import { exportConcessionExecutionInfoPdfAction } from "../application/export-concession-execution-info-pdf/export-concession-execution-info-pdf.action";

const executionInfo = str.concessions.executionInfo;

// Deleting is offered on an unpublished report only: a published one is the
// register's record of that year, and a correction is a new report.
export function ConcessionExecutionInfoActionsMenu({
    executionInfoId,
    isDeletable,
    openHref,
    publicationHref,
    reportingYear,
}: {
    readonly executionInfoId: string;
    readonly isDeletable: boolean;
    readonly openHref: string | null;
    readonly publicationHref: string;
    readonly reportingYear: number;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, startDelete] = useTransition();
    const { isPending: isExporting, exportPdf } = usePublicationFormExport({
        exportAction: () =>
            exportConcessionExecutionInfoPdfAction({ executionInfoId }),
    });

    function deleteReport() {
        startDelete(async () => {
            const result = await deleteConcessionExecutionInfoAction({
                executionInfoId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDeleteOpen(false);
            toast.success(t(executionInfo.deleteConfirm.deleted));
            router.refresh();
        });
    }

    return (
        <>
            <NkrDropdownMenu
                align="end"
                triggerLabel={executionInfo.list.actions}
            >
                {openHref !== null && (
                    <NkrDropdownMenuItem
                        label={executionInfo.actions.open}
                        render={<Link href={openHref} />}
                    />
                )}
                <NkrDropdownMenuItem
                    label={executionInfo.actions.publication}
                    render={<Link href={publicationHref} />}
                />
                <NkrDropdownMenuItem
                    disabled={isExporting}
                    label={
                        isExporting
                            ? str.publicationForms.export.exporting
                            : executionInfo.actions.downloadPdf
                    }
                    onClick={exportPdf}
                />
                {isDeletable && (
                    <NkrDropdownMenuItem
                        label={executionInfo.actions.delete}
                        onClick={() => setIsDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>
            {isDeletable && (
                <NkrConfirmationDialog
                    cancel={{ disabled: isDeleting }}
                    confirm={{
                        color: "red",
                        disabled: isDeleting,
                        labelKeyword: isDeleting
                            ? executionInfo.deleteConfirm.deleting
                            : executionInfo.deleteConfirm.confirm,
                        onClick: deleteReport,
                    }}
                    description={executionInfo.deleteConfirm.body}
                    descriptionValues={{ year: String(reportingYear) }}
                    keywords={[]}
                    onOpenChangeAction={setIsDeleteOpen}
                    open={isDeleteOpen}
                    title={executionInfo.deleteConfirm.title}
                />
            )}
        </>
    );
}
