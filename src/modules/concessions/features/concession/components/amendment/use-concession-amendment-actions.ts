"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { deleteConcessionAction } from "../../application/delete-concession/delete-concession.action";
import { discardConcessionAmendmentAction } from "../../application/discard-concession-amendment/discard-concession-amendment.action";

function concessionPath(organizationId: string, concessionId: string): string {
    return `/concedent/${organizationId}/concessions/${concessionId}`;
}

/**
 * Create/discard amendment transitions shared by the workspace header actions
 * and the per-row listing menu. Both mutations revalidate the affected pages
 * server-side; the caller decides whether to also navigate (into the new
 * amendment on create, back to the original on discard from the amendment's own
 * screens).
 */
export function useConcessionAmendmentActions(organizationId: string) {
    const t = useTranslator();
    const router = useRouter();
    const [isCreating, startCreate] = useTransition();
    const [isDiscarding, startDiscard] = useTransition();
    const [isDeleting, startDelete] = useTransition();

    function showError(error: ResultError) {
        toast.error(
            formValidationService.translateErrorMessageKeyword(
                error.messageKeyword,
                t,
            ),
        );
    }

    function createAmendment(originalConcessionId: string) {
        startCreate(async () => {
            const result = await createConcessionAmendmentAction({
                concessionId: originalConcessionId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.concessions.amendment.created));
            router.push(
                concessionPath(organizationId, result.value.amendmentId),
            );
        });
    }

    function discardAmendment(
        amendmentId: string,
        options?: { readonly redirectToOriginal?: boolean },
    ) {
        startDiscard(async () => {
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.concessions.amendment.discarded));
            if (options?.redirectToOriginal) {
                router.push(
                    concessionPath(
                        organizationId,
                        result.value.originalConcessionId,
                    ),
                );
            }
        });
    }

    function deleteConcession(
        concessionId: string,
        options?: { readonly redirectToListing?: boolean },
    ) {
        startDelete(async () => {
            const result = await deleteConcessionAction({ concessionId });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.concessions.delete.deleted));
            if (options?.redirectToListing) {
                router.push(`/concedent/${organizationId}/concessions`);
            } else {
                router.refresh();
            }
        });
    }

    return {
        isCreating,
        isDiscarding,
        isDeleting,
        createAmendment,
        discardAmendment,
        deleteConcession,
    };
}
