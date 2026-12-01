import { IconDownload } from "@tabler/icons-react";
import Link from "next/link";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    getCurrentWorkspaceLink,
    PrivatePagesUserMenu,
    signOut,
} from "@/modules/core";
import Logo from "./logo";
import { MobileNav } from "./mobile-nav";
import { type NavLink, NavLinks } from "./nav-links";
import { Button } from "./ui/button";
import type { TranslatedNavigationItem } from "./workspace-nav-links";

export async function Header({
    languageSwitcherSlot,
    navLinks,
    navLinksRightAligned = false,
    stepNavSlot,
    switcherSlot,
    workspaceNavigation,
}: {
    readonly languageSwitcherSlot?: React.ReactNode;
    readonly navLinks: readonly NavLink[];
    readonly navLinksRightAligned?: boolean;
    readonly stepNavSlot?: React.ReactNode;
    readonly switcherSlot?: React.ReactNode;
    readonly workspaceNavigation?: {
        readonly ariaLabel: string;
        readonly items: readonly TranslatedNavigationItem[];
    } | null;
}) {
    const [t, currentUser, workspaceLink] = await Promise.all([
        getTranslator(),
        authorizationService.getCurrentUserContext(),
        getCurrentWorkspaceLink(),
    ]);

    return (
        <header className="bg-white shadow-md sticky top-0 z-10">
            <div className="mx-auto flex min-h-21 w-full flex-col lg:flex-row max-w-432.5 py-1 lg:items-center justify-between gap-0.5 lg:gap-4 px-4 sm:px-10">
                <div className="flex items-center gap-3">
                    <Logo />
                    <div>
                        <p className="text-xs sm:text-sm">
                            {t(str.core.institutionalFooter.ministry)}
                        </p>
                        <p className="text-sm sm:text-base xl:text-lg font-bold">
                            {t(str.core.productName)}
                        </p>
                    </div>
                </div>
                <div className="h-px bg-blacks-200 w-full lg:hidden"></div>
                <NavLinks
                    links={navLinks}
                    rightAligned={navLinksRightAligned}
                />
                <div className="flex items-center gap-3 justify-between w-full lg:w-auto">
                    <MobileNav
                        links={navLinks}
                        stepNavSlot={stepNavSlot}
                        switcherSlot={switcherSlot}
                        workspaceNavigation={workspaceNavigation}
                    />
                    <div className="flex items-center gap-3">
                        {languageSwitcherSlot}
                        {currentUser ? (
                            <PrivatePagesUserMenu
                                firstName={currentUser.firstName}
                                imageUrl={currentUser.imageUrl}
                                lastName={currentUser.lastName}
                                signOutAction={signOut}
                                userEmail={currentUser.email}
                                workspace={workspaceLink}
                            />
                        ) : (
                            <Button
                                className="h-9 lg:h-11"
                                render={<Link href="/login" />}
                                nativeButton={false}
                                color="blue"
                                emphasis="tertiary"
                            >
                                <IconDownload
                                    data-icon="inline-start"
                                    className="-rotate-90"
                                />
                                {t(str.core.login)}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
