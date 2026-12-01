"use client";

import { IconChevronDown } from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import {
    type StepCompletion,
    StepCompletionIcon,
    StepCompletionTooltip,
} from "@/components/common/step-completion";
import { useCloseMobileNav } from "@/components/mobile-nav-context";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

export interface NavSubmenuItem {
    readonly href: string;
    readonly label: string;
}

// A collapsible group of pages under one step-navigation entry: a form's
// sections, a report's pages. It opens itself whenever the current path is one
// of its own and marks that item, so the reader always sees where they are.
export function NavSubmenu({
    activePathPrefix,
    completion,
    items,
    title,
}: {
    readonly activePathPrefix: string;
    readonly completion: StepCompletion | null;
    readonly items: readonly NavSubmenuItem[];
    readonly title: string;
}) {
    const pathname = usePathname();
    const closeMobileNav = useCloseMobileNav();
    const isActive = pathname.startsWith(activePathPrefix);
    const [open, setOpen] = useState(isActive);

    useEffect(() => {
        if (isActive) {
            setOpen(true);
        }
    }, [isActive]);

    return (
        <Collapsible
            className="flex flex-col gap-1 pl-6"
            onOpenChange={setOpen}
            open={open}
        >
            <StepCompletionTooltip state={completion}>
                <CollapsibleTrigger className="group flex min-h-9 gap-2 items-center px-2 py-1 text-muted-foreground text-xs font-semibold uppercase rounded-lg cursor-pointer hover:bg-blacks-50 transition-[background]">
                    <StepCompletionIcon state={completion} />
                    <span className="grow text-left">{title}</span>
                    <IconChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 transition-transform group-data-panel-open:rotate-180"
                    />
                </CollapsibleTrigger>
            </StepCompletionTooltip>
            <CollapsiblePanel className="flex flex-col gap-1">
                <TooltipProvider>
                    {items.map((item) => {
                        const active = pathname === item.href;

                        return (
                            <Tooltip key={item.href}>
                                <TooltipTrigger
                                    render={
                                        <Link
                                            aria-current={
                                                active ? "page" : undefined
                                            }
                                            className="group relative flex min-h-9 gap-2 items-center px-2 text-sm font-medium rounded-lg hover:bg-blacks-50 transition-[background]"
                                            href={item.href}
                                            onClick={closeMobileNav}
                                        />
                                    }
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-4 shrink-0"
                                    >
                                        <span
                                            className={[
                                                "h-4 w-1 rounded-full transition",
                                                active
                                                    ? "bg-orange-500"
                                                    : "bg-transparent",
                                            ].join(" ")}
                                        />
                                    </span>
                                    <span className="truncate">
                                        {item.label}
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                    {item.label}
                                </TooltipContent>
                            </Tooltip>
                        );
                    })}
                </TooltipProvider>
            </CollapsiblePanel>
        </Collapsible>
    );
}
