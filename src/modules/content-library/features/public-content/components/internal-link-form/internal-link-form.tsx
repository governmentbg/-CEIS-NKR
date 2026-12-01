import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { getFolderTree } from "../../../file-management";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { InternalLinkFormClient } from "./internal-link-form-client";

type InternalLinkFormProps =
    | { readonly mode: "create" }
    | { readonly mode: "edit"; readonly publicContentItemId: string };

export async function InternalLinkForm(props: InternalLinkFormProps) {
    const titleKeyword =
        props.mode === "create"
            ? str.contentLibrary.createInternalLink.title
            : str.contentLibrary.updateInternalLink.title;

    const breadcrumbs: NkrBreadcrumbItem[] = [
        {
            href: "/admin/public-content",
            label: str.contentLibrary.publicContent.title,
        },
        { label: titleKeyword },
    ];

    if (props.mode === "create") {
        const { folders } = await getFolderTree();

        return (
            <PrivatePageLayout
                breadcrumbs={breadcrumbs}
                titleKeyword={titleKeyword}
            >
                <InternalLinkFormClient mode="create" folders={folders} />
            </PrivatePageLayout>
        );
    }

    const [item, { folders }] = await Promise.all([
        loadInternalLink(props.publicContentItemId),
        getFolderTree(),
    ]);

    return (
        <PrivatePageLayout
            breadcrumbs={breadcrumbs}
            titleKeyword={titleKeyword}
        >
            <InternalLinkFormClient mode="edit" item={item} folders={folders} />
        </PrivatePageLayout>
    );
}

async function loadInternalLink(
    publicContentItemId: string,
): Promise<PublicContentItemListItem> {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (
        !item ||
        (item.type !== PublicContentItemType.InternalFolderLink &&
            item.type !== PublicContentItemType.InternalFileLink)
    ) {
        notFound();
    }

    return item;
}
