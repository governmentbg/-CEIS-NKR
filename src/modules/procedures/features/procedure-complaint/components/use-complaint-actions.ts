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
import { createProcedureComplaintAction } from "../application/create-procedure-complaint/create-procedure-complaint.action";
import { deleteProcedureComplaintAction } from "../application/delete-procedure-complaint/delete-procedure-complaint.action";

// The two complaint transitions that are single-click acts rather than forms:
// creating an empty complaint and deleting an untouched one. Each mutation
// revalidates the affected pages server-side; the caller decides whether to
// also navigate.
export function useComplaintActions({
    basePath,
    procedureId,
}: {
    readonly basePath: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isCreating, startCreate] = useTransition();
    const [isDeleting, startDelete] = useTransition();

    function showError(error: ResultError) {
        toast.error(
            formValidationService.translateErrorMessageKeyword(
                error.messageKeyword,
                t,
            ),
        );
    }

    function createComplaint() {
        startCreate(async () => {
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.procedures.complaints.create.created));
            router.push(
                `${basePath}/complaints/${result.value.procedureComplaintId}`,
            );
        });
    }

    function deleteComplaint(
        procedureComplaintId: string,
        options?: { readonly redirectToList?: boolean },
    ) {
        startDelete(async () => {
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId,
            });

            if (!result.isSuccess) {
                showError(result.error);
                return;
            }

            toast.success(t(str.procedures.complaints.delete.deleted));
            if (options?.redirectToList) {
                router.push(`${basePath}/complaints`);
            }
        });
    }

    return {
        isCreating,
        isDeleting,
        createComplaint,
        deleteComplaint,
    };
}
