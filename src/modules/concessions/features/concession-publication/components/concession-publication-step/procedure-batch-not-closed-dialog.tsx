"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function ProcedureBatchNotClosedDialog({
    open,
    onOpenChangeAction,
    procedureBatchHref,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly procedureBatchHref: string;
}) {
    const t = useTranslator();
    const copy = str.concessions.publication.publishing;

    return (
        <Dialog onOpenChange={onOpenChangeAction} open={open}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {t(copy.procedureBatchNotClosedTitle)}
                    </DialogTitle>
                    <DialogDescription>
                        {t(copy.procedureBatchNotClosedDescription)}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="sm:justify-center">
                    <Button
                        color="blue"
                        nativeButton={false}
                        render={<Link href={procedureBatchHref} />}
                    >
                        {t(copy.goToProcedureBatch)}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
