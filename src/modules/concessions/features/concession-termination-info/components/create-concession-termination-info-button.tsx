"use client";

import { IconPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { Button } from "@/components/ui/button";
import { createConcessionTerminationInfoAction } from "../application/create-concession-termination-info/create-concession-termination-info.action";

const empty = str.concessions.terminationInfo.empty;

export function CreateConcessionTerminationInfoButton({
    concessionId,
}: {
    readonly concessionId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function create() {
        startTransition(async () => {
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            toast.success(t(empty.created));
            router.refresh();
        });
    }

    return (
        <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
            <Button
                color="blue"
                disabled={isPending || isLocked}
                onClick={create}
                type="button"
            >
                <IconPlus />
                {t(isPending ? empty.creating : empty.create)}
            </Button>
        </AwaitingEnrichmentLockTooltip>
    );
}
