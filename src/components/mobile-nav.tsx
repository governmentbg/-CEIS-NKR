"use client";

import { IconMenu2 } from "@tabler/icons-react";
import { useRef, useState } from "react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { MobileNavCloseProvider } from "./mobile-nav-context";
import { type NavLink, NavLinks } from "./nav-links";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "./ui/drawer";
import {
    type TranslatedNavigationItem,
    WorkspaceNavLinks,
} from "./workspace-nav-links";

export function MobileNav({
    links,
    stepNavSlot,
    switcherSlot,
    workspaceNavigation,
}: {
    readonly links: readonly NavLink[];
    readonly stepNavSlot?: React.ReactNode;
    readonly switcherSlot?: React.ReactNode;
    readonly workspaceNavigation?: {
        readonly ariaLabel: string;
        readonly items: readonly TranslatedNavigationItem[];
    } | null;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);

    const close = () => setOpen(false);

    return (
        <Drawer open={open} onOpenChange={setOpen} direction="left">
            <DrawerTrigger
                aria-label={t(str.core.nav.openMenu)}
                className="lg:hidden inline-flex items-center justify-center rounded-lg p-1 hover:bg-blacks-50 transition-[background]"
            >
                <IconMenu2 />
            </DrawerTrigger>
            <DrawerContent
                ref={contentRef}
                onOpenAutoFocus={(event) => {
                    // Move focus into the drawer instead of leaving it on the
                    // trigger, which vaul marks aria-hidden while the drawer is
                    // open (a focused element must not be inside aria-hidden).
                    event.preventDefault();
                    contentRef.current
                        ?.querySelector<HTMLElement>("a, button")
                        ?.focus();
                }}
            >
                <DrawerHeader className="shrink-0">
                    <DrawerTitle>{t(str.core.nav.menuTitle)}</DrawerTitle>
                    <DrawerDescription className="sr-only">
                        {t(str.core.nav.menuDescription)}
                    </DrawerDescription>
                </DrawerHeader>
                <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
                    <NavLinks
                        links={links}
                        orientation="vertical"
                        onLinkClick={close}
                    />
                    {stepNavSlot ? (
                        <MobileNavCloseProvider value={close}>
                            {stepNavSlot}
                        </MobileNavCloseProvider>
                    ) : null}
                    {workspaceNavigation ? (
                        <div className="border-slate-200 mt-2 border-t pt-2">
                            {switcherSlot}
                            <WorkspaceNavLinks
                                ariaLabel={workspaceNavigation.ariaLabel}
                                items={workspaceNavigation.items}
                                onLinkClickAction={close}
                            />
                        </div>
                    ) : null}
                </div>
            </DrawerContent>
        </Drawer>
    );
}
