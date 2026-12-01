"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";

export type NavLink = {
    readonly href: string;
    readonly labelKeyword: Keyword;
};

export function NavLinks({
    links,
    rightAligned = false,
    orientation = "horizontal",
    onLinkClick,
}: {
    readonly links: readonly NavLink[];
    readonly rightAligned?: boolean;
    readonly orientation?: "horizontal" | "vertical";
    readonly onLinkClick?: () => void;
}) {
    const t = useTranslator();
    const pathname = usePathname();

    const isActive = (href: string) =>
        href === "/" ? pathname === href : pathname.startsWith(href);

    const isVertical = orientation === "vertical";
    const rightAlignedClassName = rightAligned ? " lg:ml-auto" : "";
    const activeClassName = isVertical
        ? "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-orange-500"
        : "after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-orange-500";

    return (
        <nav
            className={
                isVertical
                    ? "flex flex-col gap-1"
                    : `hidden items-center gap-1 lg:flex ${rightAlignedClassName}`
            }
        >
            {links.map((link) => (
                <Link
                    key={link.labelKeyword}
                    href={link.href}
                    onClick={onLinkClick}
                    className={`relative h-11 leading-6 font-extrabold py-0.5 flex items-center px-2 rounded-lg hover:bg-blacks-50 transition-[background] ${
                        isVertical
                            ? "justify-start text-base"
                            : "justify-center text-center xl:text-[20px] lg:text-base"
                    } ${isActive(link.href) ? activeClassName : ""}`}
                >
                    {t(link.labelKeyword)}
                </Link>
            ))}
        </nav>
    );
}
