import { str } from "@/building-blocks/application/localization";
import { Header } from "./header";
import { InstitutionalFooter } from "./institutional-footer";
import { LanguageSwitcher } from "./language-switcher";
import type { NavLink } from "./nav-links";

export const publicNavLinks: readonly NavLink[] = [
    { href: "/procedures", labelKeyword: str.core.nav.procedures },
    { href: "/concessions", labelKeyword: str.core.nav.concessions },
    { href: "/information", labelKeyword: str.core.nav.information },
    { href: "/map", labelKeyword: str.core.nav.map },
    { href: "/news", labelKeyword: str.core.nav.news },
    { href: "/about", labelKeyword: str.core.nav.about },
];

export function PublicSiteShell({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <div className="flex flex-1 flex-col">
            <Header
                languageSwitcherSlot={<LanguageSwitcher />}
                navLinks={publicNavLinks}
            />
            <main className="flex w-full flex-1 flex-col">{children}</main>
            <InstitutionalFooter />
        </div>
    );
}
