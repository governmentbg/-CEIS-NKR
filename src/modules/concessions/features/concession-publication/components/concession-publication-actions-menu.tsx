"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { Result } from "@/building-blocks/domain/result";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { usePublicationFormExport } from "@/components/publication-forms";
import { deleteConcessionAmendmentNoticeAction } from "../application/delete-concession-amendment-notice/delete-concession-amendment-notice.action";
import { deleteConcessionAwardNoticeAction } from "../application/delete-concession-award-notice/delete-concession-award-notice.action";
import { exportConcessionPublicationPdfAction } from "../application/export-concession-publication-pdf/export-concession-publication-pdf.action";
import { ConcessionPublicationKind } from "../domain/concession-publication-kind";

const publication = str.concessions.publication;

interface DeleteNoticeCopy {
    readonly action: Keyword;
    readonly title: Keyword;
    readonly description: Keyword;
    readonly deleting: Keyword;
    readonly done: Keyword;
    readonly run: (concessionId: string) => Promise<Result>;
}

// What deleting a row means depends on the row: an amendment's own drafted
// notice goes with its ground and keeps the amendment, while a concession's
// drafted award notice goes with its regime — and, under Приложение № 4, with
// the Формуляр beside it — and frees the subject.
const deleteNoticeCopyByKind: Readonly<
    Record<ConcessionPublicationKind, DeleteNoticeCopy>
> = {
    [ConcessionPublicationKind.AmendmentNotice]: {
        action: publication.deleteAmendmentNotice,
        title: publication.deleteAmendmentNoticeTitle,
        description: publication.deleteAmendmentNoticeDescription,
        deleting: publication.deletingAmendmentNotice,
        done: publication.deleteAmendmentNoticeDone,
        run: (concessionId) =>
            deleteConcessionAmendmentNoticeAction({ concessionId }),
    },
    [ConcessionPublicationKind.AwardNotice]: {
        action: publication.deleteAwardNotice,
        title: publication.deleteAwardNoticeTitle,
        description: publication.deleteAwardNoticeDescription,
        deleting: publication.deletingAwardNotice,
        done: publication.deleteAwardNoticeDone,
        run: (concessionId) =>
            deleteConcessionAwardNoticeAction({ concessionId }),
    },
};

// A ЗПБ/ЗВ amendment's drafted Формуляр при изменение carries no ground and
// no companion notice, so deleting it speaks of the form alone.
const deleteLotFormAmendmentCopy: DeleteNoticeCopy = {
    action: publication.lotForm.deleteForm,
    title: publication.lotForm.deleteAmendmentTitle,
    description: publication.lotForm.deleteAmendmentDescription,
    deleting: publication.lotForm.deletingForm,
    done: publication.lotForm.deleteAmendmentDone,
    run: (concessionId) =>
        deleteConcessionAmendmentNoticeAction({ concessionId }),
};

// A drafted Формуляр under Приложение № 4 is deleted with any TED notice
// minted beside it, and is called a Формуляр rather than an обявление
// (docs/adr/0014-zpb-zv-concession-lot-forms.md).
const deleteLotFormCopy: DeleteNoticeCopy = {
    action: publication.lotForm.deleteForm,
    title: publication.lotForm.deleteFormTitle,
    description: publication.lotForm.deleteFormDescription,
    deleting: publication.lotForm.deletingForm,
    done: publication.lotForm.deleteFormDone,
    run: (concessionId) => deleteConcessionAwardNoticeAction({ concessionId }),
};

function resolveDeleteCopy(
    kind: ConcessionPublicationKind,
    isLotForm: boolean,
    isLotFormConcession: boolean,
): DeleteNoticeCopy {
    if (
        isLotFormConcession &&
        kind === ConcessionPublicationKind.AmendmentNotice
    ) {
        return deleteLotFormAmendmentCopy;
    }

    if (isLotForm && kind === ConcessionPublicationKind.AwardNotice) {
        return deleteLotFormCopy;
    }

    return deleteNoticeCopyByKind[kind];
}

// Deleting is offered only on a drafted notice the concession's author may give
// up: the legal ground freezes with an amendment notice, and the regime with an
// award notice, so an operator who reconsiders gives up the notice and the
// choice together and keeps everything else. Destructive and confirmable,
// because discarding a drafted legal notice is exactly what an audit trail is
// for (docs/adr/0013-concession-amendment-publication-forms.md,
// docs/adr/0032-zk-light-regime-social-services-notices.md).
export function ConcessionPublicationActionsMenu({
    concessionId,
    concessionPublicationId,
    href,
    isDeletable,
    isEditable,
    isLotForm,
    isLotFormConcession,
    kind,
}: {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly href: string | null;
    readonly isDeletable: boolean;
    readonly isEditable: boolean;
    readonly isLotForm: boolean;
    readonly isLotFormConcession: boolean;
    readonly kind: ConcessionPublicationKind;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, startDelete] = useTransition();
    const { isPending: isExporting, exportPdf } = usePublicationFormExport({
        exportAction: () =>
            exportConcessionPublicationPdfAction({ concessionPublicationId }),
    });
    const formCopy = isLotForm ? publication.lotForm : str.publicationForms;
    const deleteCopy = resolveDeleteCopy(kind, isLotForm, isLotFormConcession);

    function deleteNotice() {
        startDelete(async () => {
            const result = await deleteCopy.run(concessionId);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDeleteOpen(false);
            toast.success(t(deleteCopy.done));
            router.refresh();
        });
    }

    return (
        <>
            <NkrDropdownMenu
                align="end"
                triggerLabel={
                    isLotForm
                        ? publication.lotForm.actions
                        : publication.actions
                }
            >
                {href !== null && (
                    <NkrDropdownMenuItem
                        label={isEditable ? formCopy.open : formCopy.view}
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
                {isDeletable && (
                    <NkrDropdownMenuItem
                        label={deleteCopy.action}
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
                            ? deleteCopy.deleting
                            : deleteCopy.action,
                        onClick: deleteNotice,
                    }}
                    description={deleteCopy.description}
                    keywords={[]}
                    onOpenChangeAction={setIsDeleteOpen}
                    open={isDeleteOpen}
                    title={deleteCopy.title}
                />
            )}
        </>
    );
}
