import { notFound } from "next/navigation";

import { type Keyword, str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import {
    isPageBackedPublicContentItemType,
    type PageBackedPublicContentItemType,
    PublicContentItemType,
} from "../../domain/public-content-item-type";
import { contentPageRepository } from "../../infrastructure/content-page-repository";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { PageFormClient } from "./page-form-client";

const pageFormKeywordsByType: Record<
    PageBackedPublicContentItemType,
    {
        readonly createTitle: Keyword;
        readonly updateTitle: Keyword;
    }
> = {
    [PublicContentItemType.Page]: {
        createTitle: str.contentLibrary.createPage.title,
        updateTitle: str.contentLibrary.updatePage.title,
    },
    [PublicContentItemType.ReferencePage]: {
        createTitle: str.contentLibrary.createReferencePage.title,
        updateTitle: str.contentLibrary.updateReferencePage.title,
    },
};

type PageFormProps =
    | {
          readonly mode: "create";
          readonly type: PageBackedPublicContentItemType;
      }
    | { readonly mode: "edit"; readonly publicContentItemId: string };

export async function PageForm(props: PageFormProps) {
    if (props.mode === "create") {
        const titleKeyword = pageFormKeywordsByType[props.type].createTitle;
        const breadcrumbs: NkrBreadcrumbItem[] = [
            {
                href: "/admin/public-content",
                label: str.contentLibrary.publicContent.title,
            },
            { label: titleKeyword },
        ];

        return (
            <PrivatePageLayout
                breadcrumbs={breadcrumbs}
                titleKeyword={titleKeyword}
            >
                <PageFormClient mode="create" type={props.type} />
            </PrivatePageLayout>
        );
    }

    const { item, htmlContent, type } = await loadPage(
        props.publicContentItemId,
    );
    const titleKeyword = pageFormKeywordsByType[type].updateTitle;
    const breadcrumbs: NkrBreadcrumbItem[] = [
        {
            href: "/admin/public-content",
            label: str.contentLibrary.publicContent.title,
        },
        { label: titleKeyword },
    ];

    return (
        <PrivatePageLayout
            breadcrumbs={breadcrumbs}
            titleKeyword={titleKeyword}
        >
            <PageFormClient
                htmlContent={htmlContent}
                item={item}
                mode="edit"
                type={type}
            />
        </PrivatePageLayout>
    );
}

async function loadPage(publicContentItemId: string): Promise<{
    readonly item: PublicContentItemListItem;
    readonly htmlContent: string;
    readonly type: PageBackedPublicContentItemType;
}> {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (
        !item ||
        !isPageBackedPublicContentItemType(item.type) ||
        !item.pageId
    ) {
        notFound();
    }

    const contentPage = await contentPageRepository.findById(item.pageId);

    if (!contentPage) {
        notFound();
    }

    return { item, htmlContent: contentPage.htmlContent, type: item.type };
}
