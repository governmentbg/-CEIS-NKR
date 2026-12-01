"use client";

import { IconFileSpreadsheet } from "@tabler/icons-react";
import { useSearchParams } from "next/navigation";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { buttonVariants } from "@/components/ui/button";

export type ApplicationLogExportLinkProps = {
    readonly href: string;
};

/**
 * Downloads the log rows matching the filters currently in the URL. It links to
 * the export route with those parameters verbatim rather than re-deriving them,
 * so the file always covers the same rows the screen is showing.
 */
export function ApplicationLogExportLink({
    href,
}: ApplicationLogExportLinkProps) {
    const params = useSearchParams();
    const t = useTranslator();
    const query = params.toString();
    const label = t(str.core.applicationLog.export);

    return (
        // A plain anchor, not next/link: the response is a file download, which
        // must not be routed through the client-side navigation cache.
        <a
            href={query ? `${href}?${query}` : href}
            aria-label={label}
            title={label}
            className={buttonVariants({
                color: "blue",
                emphasis: "tertiary",
                size: "icon-sm",
            })}
        >
            <IconFileSpreadsheet aria-hidden="true" className="size-4" />
        </a>
    );
}
