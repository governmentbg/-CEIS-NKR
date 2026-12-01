"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { Fragment } from "react";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

// A crumb is either a localized `label` (keyword) or a raw `text` (already
// resolved data such as an entity name that has no keyword).
export type NkrBreadcrumbItem = {
    label?: Keyword;
    text?: string;
    href?: string;
};

export function NkrBreadcrumb({
    items,
    boldCurrent = false,
}: {
    items: readonly NkrBreadcrumbItem[];
    boldCurrent?: boolean;
}) {
    const t = useTranslator();
    const previousItem = items[items.length - 2];

    const labelOf = (item: NkrBreadcrumbItem): string =>
        item.text ?? (item.label ? t(item.label) : "");

    return (
        <Breadcrumb className="flex items-center gap-3">
            {previousItem?.href && (
                <Link
                    aria-label={t(str.core.back)}
                    className="text-blue-900 transition-colors hover:text-blue-500"
                    href={previousItem.href}
                >
                    <IconArrowLeft className="size-5" />
                </Link>
            )}
            <BreadcrumbList>
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;

                    return (
                        <Fragment
                            key={`${item.href ?? ""}-${item.text ?? item.label ?? index}`}
                        >
                            <BreadcrumbItem>
                                {item.href && !isLast ? (
                                    <BreadcrumbLink
                                        render={<Link href={item.href} />}
                                    >
                                        {labelOf(item)}
                                    </BreadcrumbLink>
                                ) : (
                                    <BreadcrumbPage
                                        bold={isLast && boldCurrent}
                                    >
                                        {labelOf(item)}
                                    </BreadcrumbPage>
                                )}
                            </BreadcrumbItem>
                            {!isLast && <BreadcrumbSeparator />}
                        </Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
