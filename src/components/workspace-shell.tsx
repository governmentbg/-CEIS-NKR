import PageContent from "./page/page-content";

export function WorkspaceShell({
    children,
    sidebar,
    header,
}: {
    children: React.ReactNode;
    sidebar: React.ReactNode;
    header?: React.ReactNode;
}) {
    return (
        <PageContent>
            <div className="flex flex-col flex-1 gap-8">
                {header}
                <div className="grid flex-1 gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
                    {sidebar}
                    <div className="min-w-0">{children}</div>
                </div>
            </div>
        </PageContent>
    );
}
