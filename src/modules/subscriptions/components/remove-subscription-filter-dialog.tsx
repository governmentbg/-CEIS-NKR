"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { removeSubscriptionFilterAction } from "../application/remove-subscription-filter/remove-subscription-filter.action";

export function RemoveSubscriptionFilterDialog({
    open,
    onOpenChangeAction,
    emailSubscriptionId,
    filterId,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly emailSubscriptionId: string;
    readonly filterId: string | null;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function handleConfirm() {
        if (!filterId) {
            return;
        }

        startTransition(async () => {
            const result = await removeSubscriptionFilterAction({
                emailSubscriptionId,
                filterId,
            });

            if (result.isSuccess) {
                toast.success(t(str.subscriptions.manage.filterRemoved));
                onOpenChangeAction(false);
                router.refresh();
                return;
            }

            formValidationService.showToastError(result.error, t);
        });
    }

    return (
        <NkrConfirmationDialog
            cancel={{ disabled: isPending }}
            confirm={{
                color: "red",
                disabled: isPending,
                labelKeyword: str.subscriptions.manage.removeAction,
                onClick: handleConfirm,
            }}
            description={str.subscriptions.manage.removeConfirmBody}
            keywords={[]}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.subscriptions.manage.removeConfirmTitle}
        />
    );
}
