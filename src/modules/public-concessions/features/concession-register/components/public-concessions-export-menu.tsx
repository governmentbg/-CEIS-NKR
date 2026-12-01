"use client";

import { IconDownload } from "@tabler/icons-react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type PublicConcessionsExportMenuProps = {
    /** Export route URL for the current filters/sort, Excel format. */
    readonly excelHref: string;
    /** Export route URL for the current filters/sort, CSV format. */
    readonly csvHref: string;
};

/**
 * Each item is a plain anchor to the export route rather than a click handler:
 * the response is a file download, which the browser handles on its own once
 * the request lands, with no client-side state to manage in the meantime.
 */
export function PublicConcessionsExportMenu({
    excelHref,
    csvHref,
}: PublicConcessionsExportMenuProps) {
    const t = useTranslator();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button emphasis="secondary" type="button" />}
            >
                <IconDownload aria-hidden="true" className="size-4" />
                {t(str.concessions.publicRegister.export.button)}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem render={<a href={excelHref} />}>
                    {t(str.concessions.publicRegister.export.excel)}
                </DropdownMenuItem>
                <DropdownMenuItem render={<a href={csvHref} />}>
                    {t(str.concessions.publicRegister.export.csv)}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
