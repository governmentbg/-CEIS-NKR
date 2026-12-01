import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { ExternalLinkFormClient } from "./external-link-form-client";

type ExternalLinkFormProps =
    | { readonly mode: "create" }
    | { readonly mode: "edit"; readonly publicContentItemId: string };

export async function ExternalLinkForm(props: ExternalLinkFormProps) {
    const titleKeyword =
        props.mode === "create"
            ? str.contentLibrary.createExternalLink.title
            : str.contentLibrary.updateExternalLink.title;

    const breadcrumbs: NkrBreadcrumbItem[] = [
        {
            href: "/admin/public-content",
            label: str.contentLibrary.publicContent.title,
        },
        { label: titleKeyword },
    ];

    if (props.mode === "create") {
        return (
            <PrivatePageLayout
                breadcrumbs={breadcrumbs}
                titleKeyword={titleKeyword}
            >
                <ExternalLinkFormClient mode="create" />
            </PrivatePageLayout>
        );
    }

    const item = await loadExternalLink(props.publicContentItemId);

    return (
        <PrivatePageLayout
            breadcrumbs={breadcrumbs}
            titleKeyword={titleKeyword}
        >
            <ExternalLinkFormClient mode="edit" item={item} />
        </PrivatePageLayout>
    );
}

async function loadExternalLink(
    publicContentItemId: string,
): Promise<PublicContentItemListItem> {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (item?.type !== PublicContentItemType.ExternalLink) {
        notFound();
    }

    return item;
}
