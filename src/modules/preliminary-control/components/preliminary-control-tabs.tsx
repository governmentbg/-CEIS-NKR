"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import { preliminaryControlPath } from "../application/preliminary-control-paths";

const tabClassName =
    "relative -mb-px min-h-11 px-4 text-sm font-bold transition-colors";

const tabs: ReadonlyArray<{
    readonly label: Keyword;
    readonly segment: string;
}> = [
    { label: str.preliminaryControl.tabs.opinion, segment: "opinion" },
    {
        label: str.preliminaryControl.tabs.recommendationsReport,
        segment: "recommendations-report",
    },
];

export function PreliminaryControlTabs({
    controlId,
}: {
    readonly controlId: string;
}) {
    const t = useTranslator();
    const pathname = usePathname();

    return (
        <nav
            aria-label={t(str.preliminaryControl.tabs.label)}
            className="flex gap-1 border-b border-slate-200"
        >
            {tabs.map((tab) => {
                const href = `${preliminaryControlPath(controlId)}/${tab.segment}`;
                const active = pathname === href;

                return (
                    <Link
                        aria-current={active ? "page" : undefined}
                        className={cn(
                            tabClassName,
                            active
                                ? "text-blue-900"
                                : "text-muted-foreground hover:text-blue-900",
                        )}
                        href={href}
                        key={tab.segment}
                    >
                        {t(tab.label)}
                        <span
                            aria-hidden="true"
                            className={cn(
                                "absolute inset-x-0 bottom-0 h-0.5 rounded-full transition",
                                active ? "bg-orange-500" : "bg-transparent",
                            )}
                        />
                    </Link>
                );
            })}
        </nav>
    );
}
