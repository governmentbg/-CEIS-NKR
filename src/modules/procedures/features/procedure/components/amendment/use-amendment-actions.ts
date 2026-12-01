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
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { deleteProcedureAction } from "../../application/delete-procedure/delete-procedure.action";
import { discardProcedureAmendmentAction } from "../../application/discard-procedure-amendment/discard-procedure-amendment.action";

function procedurePath(organizationId: string, procedureId: string): string {
    return `/concedent/${organizationId}/procedures/${procedureId}`;
}

/**
 * Create/discard amendment transitions shared by the workspace header actions
 * and the per-row listing menu. Both mutations revalidate the affected pages
 * server-side; the caller decides whether to also navigate (into the new
 * amendment on create, back to the original on discard from the amendment's own
 * screens).
 */
export function useAmendmentActions(organizationId: string) {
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

    function createAmendment(originalProcedureId: string) {
        startCreate(async () => {
            const result = await createProcedureAmendmentAction({
                procedureId: originalProcedureId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.procedures.amendment.created));
            router.push(
                procedurePath(organizationId, result.value.amendmentId),
            );
        });
    }

    function discardAmendment(
        amendmentId: string,
        options?: { readonly redirectToOriginal?: boolean },
    ) {
        startDiscard(async () => {
            const result = await discardProcedureAmendmentAction({
                amendmentId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.procedures.amendment.discarded));
            if (options?.redirectToOriginal) {
                router.push(
                    procedurePath(
                        organizationId,
                        result.value.originalProcedureId,
                    ),
                );
            }
        });
    }

    function deleteProcedure(
        procedureId: string,
        options?: { readonly redirectToListing?: boolean },
    ) {
        startDelete(async () => {
            const result = await deleteProcedureAction({ procedureId });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.procedures.delete.deleted));
            if (options?.redirectToListing) {
                router.push(`/concedent/${organizationId}/procedures`);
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
        deleteProcedure,
    };
}
