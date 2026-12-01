import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PublicPageLayout from "@/components/page/public-page-layout";
import type { SystemPageType } from "../../domain/system-page-type";
import { systemPageReadOnlyRepository } from "../../infrastructure/system-page-read-only-repository";
import { systemPageTypeKeywords } from "../system-page-type-labels";
import { SystemPageBody } from "./system-page-body";

export async function SystemPageView({
    type,
}: {
    readonly type: SystemPageType;
}) {
    const [t, page] = await Promise.all([
        getTranslator(),
        systemPageReadOnlyRepository.findContentByType(type),
    ]);

    const title = t(systemPageTypeKeywords[type]);
    const breadcrumbs: NkrBreadcrumbItem[] = [
        { href: "/", label: str.core.start },
        { text: title },
    ];

    // A page the footer links to must never 404: until an administrator
    // authors it there is no row, and an empty state is the correct answer.
    return (
        <PublicPageLayout breadcrumbs={breadcrumbs} title={title}>
            {page?.htmlContent ? (
                <SystemPageBody content={page.htmlContent} />
            ) : (
                <NkrMessage
                    description={str.systemPages.view.empty}
                    variant="info"
                />
            )}
        </PublicPageLayout>
    );
}
