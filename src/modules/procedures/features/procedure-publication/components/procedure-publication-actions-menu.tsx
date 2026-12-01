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
import { deleteProcedureOpeningNoticeAction } from "../application/delete-procedure-opening-notice/delete-procedure-opening-notice.action";
import { exportProcedurePublicationPdfAction } from "../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action";
import { ProcedurePublicationDocumentVariant } from "../domain/procedure-publication-document-variant";

const publication = str.procedures.publication;

// Deleting is offered only on the procedure's own drafted opening notice: the
// form key — and with it the regime of the whole procedure — freezes with the
// notice and locks the subject, so an officer who reconsiders gives up the
// notice and its author-entered answers to choose again. Destructive and
// confirmable, because discarding a drafted legal notice is exactly what an
// audit trail is for (docs/adr/0032-zk-light-regime-social-services-notices.md).
export function ProcedurePublicationActionsMenu({
    procedureId,
    procedurePublicationId,
    href,
    isDeletable,
    isEditable,
    hasConsolidatedVersion,
}: {
    readonly procedureId: string;
    readonly procedurePublicationId: string;
    readonly href: string | null;
    readonly isDeletable: boolean;
    readonly isEditable: boolean;
    readonly hasConsolidatedVersion: boolean;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, startDelete] = useTransition();
    const { isPending: isExporting, exportPdf } = usePublicationFormExport({
        exportAction: () =>
            exportProcedurePublicationPdfAction({ procedurePublicationId }),
    });
    const {
        isPending: isExportingConsolidatedVersion,
        exportPdf: exportConsolidatedVersion,
    } = usePublicationFormExport({
        exportAction: () =>
            exportProcedurePublicationPdfAction({
                procedurePublicationId,
                variant: ProcedurePublicationDocumentVariant.Consolidated,
            }),
    });

    function deleteNotice() {
        startDelete(async () => {
            const result = await deleteProcedureOpeningNoticeAction({
                procedureId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDeleteOpen(false);
            toast.success(t(publication.deleteOpeningNoticeDone));
            router.refresh();
        });
    }

    return (
        <>
            <NkrDropdownMenu align="end" triggerLabel={publication.actions}>
                {href !== null && (
                    <NkrDropdownMenuItem
                        label={
                            isEditable
                                ? str.publicationForms.open
                                : str.publicationForms.view
                        }
                        render={<Link href={href} />}
                    />
                )}
                <NkrDropdownMenuItem
                    disabled={isExporting}
                    label={
                        isExporting
                            ? str.publicationForms.export.exporting
                            : str.publicationForms.export.action
                    }
                    onClick={exportPdf}
                />
                {hasConsolidatedVersion && (
                    <NkrDropdownMenuItem
                        disabled={isExportingConsolidatedVersion}
                        label={
                            isExportingConsolidatedVersion
                                ? str.publicationForms.export.exporting
                                : publication.exportConsolidatedVersion
                        }
                        onClick={exportConsolidatedVersion}
                    />
                )}
                {isDeletable && (
                    <NkrDropdownMenuItem
                        label={publication.deleteOpeningNotice}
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
                            ? publication.deletingOpeningNotice
                            : publication.deleteOpeningNotice,
                        onClick: deleteNotice,
                    }}
                    description={publication.deleteOpeningNoticeDescription}
                    keywords={[]}
                    onOpenChangeAction={setIsDeleteOpen}
                    open={isDeleteOpen}
                    title={publication.deleteOpeningNoticeTitle}
                />
            )}
        </>
    );
}
