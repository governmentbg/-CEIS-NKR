import {
    getWorkspaceNavigation,
    Header,
    InstitutionalFooter,
    WorkspaceNavigation,
    WorkspaceShell,
} from "@/components";
import { OrganizationSwitcher } from "@/modules/core";

export default async function WorkspaceLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const [workspaceNavigation] = await Promise.all([getWorkspaceNavigation()]);

    // Placed in both the mobile drawer (via Header) and the desktop sidebar;
    // only one is visible per breakpoint. The element is rendered in both
    // positions, so the switcher's lightweight lookup runs for each — acceptable
    // here since these pages are force-dynamic.
    const switcher = workspaceNavigation ? <OrganizationSwitcher /> : null;

    return (
        <div className="flex flex-1 flex-col">
            <Header
                navLinks={[]}
                navLinksRightAligned={true}
                switcherSlot={switcher}
                workspaceNavigation={workspaceNavigation}
            />
            <main className="flex w-full flex-1 flex-col">
                {workspaceNavigation ? (
                    <WorkspaceShell
                        sidebar={
                            <WorkspaceNavigation
                                ariaLabel={workspaceNavigation.ariaLabel}
                                items={workspaceNavigation.items}
                            >
                                {switcher}
                            </WorkspaceNavigation>
                        }
                    >
                        {children}
                    </WorkspaceShell>
                ) : (
                    children
                )}
            </main>
            <InstitutionalFooter />
        </div>
    );
}
