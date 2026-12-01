"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type TranslatedNavigationItem = {
    group: "main" | "organization" | "content-library" | "application-log";
    label: string;
    url: string;
};

export function WorkspaceNavLinks({
    ariaLabel,
    items,
    onLinkClickAction,
}: {
    ariaLabel: string;
    items: readonly TranslatedNavigationItem[];
    onLinkClickAction?: () => void;
}) {
    const pathname = usePathname();
    const activeUrl = findActiveUrl(pathname, items);

    return (
        <nav
            aria-label={ariaLabel}
            className="flex gap-2 px-4 pb-3 grow flex-col"
        >
            {items.map((item, index) => {
                const active = item.url === activeUrl;
                const separatedFromPrevious =
                    index > 0 && items[index - 1]?.group !== item.group;

                return (
                    <div
                        className={
                            separatedFromPrevious
                                ? "border-slate-300 mt-2 order-l-0 border-t pt-2"
                                : undefined
                        }
                        key={item.url}
                    >
                        <Link
                            aria-current={active ? "page" : undefined}
                            className="group relative flex min-h-11 gap-2 items-center px-2 text-sm font-bold rounded-lg hover:bg-blacks-50 transition-[background]"
                            href={item.url}
                            onClick={onLinkClickAction}
                        >
                            <span
                                aria-hidden="true"
                                className={[
                                    "h-5 w-1 rounded-full transition",
                                    active ? "bg-orange-500" : "bg-transparent",
                                ].join(" ")}
                            />
                            <span className="truncate">{item.label}</span>
                        </Link>
                    </div>
                );
            })}
        </nav>
    );
}

function findActiveUrl(
    pathname: string,
    items: readonly TranslatedNavigationItem[],
): string | undefined {
    let activeUrl: string | undefined;

    for (const item of items) {
        const isMatch =
            pathname === item.url || pathname.startsWith(`${item.url}/`);

        if (isMatch && item.url.length > (activeUrl?.length ?? 0)) {
            activeUrl = item.url;
        }
    }

    return activeUrl;
}
