"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

export interface PublicationFormTab {
    readonly id: string;
    readonly label: string;
    readonly href: string;
    readonly hasError?: boolean;
}

interface PublicationFormTabsProps {
    readonly tabs: readonly PublicationFormTab[];
    readonly activeId: string;
}

export function PublicationFormTabs({
    tabs,
    activeId,
}: PublicationFormTabsProps) {
    const t = useTranslator();

    return (
        <nav
            aria-label={t(str.publicationForms.tabs.label)}
            className="flex flex-wrap gap-1 border-b border-border"
        >
            {tabs.map((tab) => {
                const active = tab.id === activeId;

                return (
                    <Link
                        aria-current={active ? "page" : undefined}
                        className={cn(
                            "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors",
                            active
                                ? "border-blue-600 font-semibold text-blue-700"
                                : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                        href={tab.href}
                        key={tab.id}
                    >
                        {tab.label}
                        {tab.hasError && (
                            <span
                                aria-label={t(
                                    str.publicationForms.tabs.hasError,
                                )}
                                className="size-2 shrink-0 rounded-full bg-destructive"
                                role="img"
                            />
                        )}
                    </Link>
                );
            })}
        </nav>
    );
}
