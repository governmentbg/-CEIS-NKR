"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";

type DecisionPublicationRequiredDialogProps = {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly publicationFormHref: string;
};

// Controlled by the versions component, because the generate button that opens
// it belongs to the version sections rather than to this dialog.
function DecisionPublicationRequiredDialog({
    open,
    onOpenChangeAction,
    publicationFormHref,
}: DecisionPublicationRequiredDialogProps) {
    const t = useTranslator();

    return (
        <NkrDialog
            description={
                str.procedures.decision.versions.publicationRequiredDescription
            }
            footer={
                <>
                    <DialogClose render={<Button emphasis="secondary" />}>
                        {t(str.core.dialog.cancel)}
                    </DialogClose>
                    <Button
                        color="blue"
                        nativeButton={false}
                        render={<Link href={publicationFormHref} />}
                    >
                        {t(
                            str.procedures.decision.versions
                                .goToPublicationForm,
                        )}
                    </Button>
                </>
            }
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.procedures.decision.versions.publicationRequiredTitle}
        />
    );
}

export type { DecisionPublicationRequiredDialogProps };
export { DecisionPublicationRequiredDialog };
