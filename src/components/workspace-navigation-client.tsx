"use client";

import {
    type TranslatedNavigationItem,
    WorkspaceNavLinks,
} from "./workspace-nav-links";

export function WorkspaceNavigationClient({
    ariaLabel,
    children,
    items,
}: {
    ariaLabel: string;
    children?: React.ReactNode;
    items: readonly TranslatedNavigationItem[];
}) {
    return (
        <aside className="border-slate-200 border-r hidden lg:flex flex-col">
            <div className="sticky top-22 self-start w-full">
                {children}
                <WorkspaceNavLinks ariaLabel={ariaLabel} items={items} />
            </div>
        </aside>
    );
}
