"use client";

import { IconTrash } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { deleteConcessionTerminationInfoAction } from "../application/delete-concession-termination-info/delete-concession-termination-info.action";

const deleteKeywords = str.concessions.terminationInfo.delete;

export function ConcessionTerminationInfoDeleteAction({
    terminationInfoId,
}: {
    readonly terminationInfoId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending
        ? deleteKeywords.deleting
        : deleteKeywords.action;

    function remove() {
        startTransition(async () => {
            const result = await deleteConcessionTerminationInfoAction({
                terminationInfoId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(deleteKeywords.deleted));
            router.refresh();
        });
    }

    return (
        <>
            <Button
                color="red"
                disabled={isPending}
                emphasis="tertiary"
                onClick={() => setOpen(true)}
                size="sm"
                type="button"
            >
                <IconTrash />
                {t(labelKeyword)}
            </Button>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "red",
                    labelKeyword,
                    disabled: isPending,
                    onClick: remove,
                }}
                description={deleteKeywords.confirmDescription}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={deleteKeywords.confirmTitle}
            />
        </>
    );
}
