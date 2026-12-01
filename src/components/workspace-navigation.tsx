import type { TranslatedNavigationItem } from "./workspace-nav-links";
import { WorkspaceNavigationClient } from "./workspace-navigation-client";

export function WorkspaceNavigation({
    ariaLabel,
    children,
    items,
}: {
    ariaLabel: string;
    children?: React.ReactNode;
    items: readonly TranslatedNavigationItem[];
}) {
    return (
        <WorkspaceNavigationClient ariaLabel={ariaLabel} items={items}>
            {children}
        </WorkspaceNavigationClient>
    );
}
