"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import { createProcedureCorrigendumAction } from "../application/create-procedure-corrigendum/create-procedure-corrigendum.action";

export function CreateProcedureCorrigendumButton({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function create() {
        startTransition(async () => {
            const result = await createProcedureCorrigendumAction({
                procedureId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            toast.success(t(str.procedures.publication.corrigendumCreated));
            const { procedurePublicationId, firstSectionId } = result.value;
            if (firstSectionId === null) {
                router.refresh();
                return;
            }

            router.push(
                `/concedent/${organizationId}/procedures/${procedureId}/publication-form/${procedurePublicationId}/${firstSectionId}`,
            );
        });
    }

    return (
        <div className="flex flex-col items-start gap-4 rounded-lg border border-border p-6">
            <p className="text-muted-foreground text-sm">
                {t(str.procedures.publication.corrigendumEmpty)}
            </p>
            <Button color="orange" disabled={isPending} onClick={create}>
                {t(
                    isPending
                        ? str.procedures.publication.creatingCorrigendum
                        : str.procedures.publication.createCorrigendum,
                )}
            </Button>
        </div>
    );
}
