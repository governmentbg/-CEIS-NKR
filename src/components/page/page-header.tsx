import type { Keyword } from "@/building-blocks/application/localization-client";
import {
    NkrBreadcrumb,
    type NkrBreadcrumbItem,
} from "@/components/page/nkr-breadcrumb";
import { PageTitle } from "@/components/page/page-title";

function PageHeader({
    titleKeyword,
    title,
    breadcrumbs,
}: {
    titleKeyword?: Keyword;
    title?: string;
    breadcrumbs?: readonly NkrBreadcrumbItem[];
}) {
    return (
        <section className="w-full bg-blue-50">
            <div className="max-w-7xl mx-auto px-3 py-2.5 sm:px-6 sm:py-5 w-full grid sm:gap-5 gap-2.5">
                {breadcrumbs && breadcrumbs.length > 0 && (
                    <NkrBreadcrumb items={breadcrumbs} />
                )}
                <PageTitle titleKeyword={titleKeyword} title={title} />
            </div>
        </section>
    );
}

export default PageHeader;
