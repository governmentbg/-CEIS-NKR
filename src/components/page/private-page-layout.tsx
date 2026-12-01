"use client";

import type { Keyword } from "@/building-blocks/application/localization-client";
import { NkrBreadcrumb, type NkrBreadcrumbItem } from "./nkr-breadcrumb";
import { PageTitle } from "./page-title";

function PrivatePageLayout({
    children,
    titleKeyword,
    title,
    breadcrumbs,
    action,
    alignStart = false,
}: {
    children: React.ReactNode;
    titleKeyword?: Keyword;
    title?: string;
    breadcrumbs?: readonly NkrBreadcrumbItem[];
    action?: React.ReactNode;
    alignStart?: boolean;
}) {
    return (
        <div className="flex flex-col gap-4">
            <div>
                <div
                    className={`flex justify-between gap-4 flex-wrap ${
                        alignStart ? "items-start" : "items-end"
                    }`}
                >
                    <div>
                        {breadcrumbs && breadcrumbs.length > 0 && (
                            <NkrBreadcrumb items={breadcrumbs} />
                        )}
                        <PageTitle
                            titleKeyword={titleKeyword}
                            title={title}
                            size="small"
                        />
                    </div>
                    {action && <div className="shrink-0">{action}</div>}
                </div>
            </div>
            {children}
        </div>
    );
}

export default PrivatePageLayout;
