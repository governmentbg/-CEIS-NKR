"use client";

import type { Keyword } from "@/building-blocks/application/localization-client";
import type { NkrBreadcrumbItem } from "./nkr-breadcrumb";
import PageContent from "./page-content";
import PageHeader from "./page-header";

function PublicPageLayout({
    children,
    titleKeyword,
    title,
    breadcrumbs,
}: {
    children: React.ReactNode;
    titleKeyword?: Keyword;
    title?: string;
    breadcrumbs?: readonly NkrBreadcrumbItem[];
    action?: React.ReactNode;
}) {
    return (
        <section className="grid gap-4">
            <PageHeader
                titleKeyword={titleKeyword}
                title={title}
                breadcrumbs={breadcrumbs}
            />
            <PageContent>{children}</PageContent>
        </section>
    );
}

export default PublicPageLayout;
