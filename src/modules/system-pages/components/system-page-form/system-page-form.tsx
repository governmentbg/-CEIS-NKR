import { getTranslator, str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import type { SystemPageType } from "../../domain/system-page-type";
import { systemPageReadOnlyRepository } from "../../infrastructure/system-page-read-only-repository";
import { systemPageTypeKeywords } from "../system-page-type-labels";
import { SystemPageFormClient } from "./system-page-form-client";

export async function SystemPageForm({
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
        {
            href: "/admin/system-pages",
            label: str.systemPages.list.title,
        },
        { text: title },
    ];

    return (
        <PrivatePageLayout breadcrumbs={breadcrumbs} title={title}>
            <SystemPageFormClient
                htmlContent={page?.htmlContent ?? ""}
                type={type}
            />
        </PrivatePageLayout>
    );
}
