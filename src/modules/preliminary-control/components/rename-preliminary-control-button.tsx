"use client";

import { useState } from "react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import { RenamePreliminaryControlDialog } from "./rename-preliminary-control-dialog";

export function RenamePreliminaryControlButton({
    controlId,
    name,
}: {
    readonly controlId: string;
    readonly name: string;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                color="blue"
                emphasis="secondary"
                onClick={() => setOpen(true)}
                type="button"
            >
                {t(str.preliminaryControl.rename.open)}
            </Button>
            <RenamePreliminaryControlDialog
                controlId={controlId}
                name={name}
                onOpenChangeAction={setOpen}
                open={open}
            />
        </>
    );
}
