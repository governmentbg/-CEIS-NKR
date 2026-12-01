import Link from "next/link";

import {
    getTranslator,
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { cn } from "@/components/lib/utils";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { Badge } from "@/components/ui/badge";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { groupPublicContentItemsByType } from "../group-public-content-items-by-type";
import { publicContentItemIconByType } from "../public-content-item-icon";
import { PublicContentItemActionsMenu } from "./public-content-item-actions-menu";

export async function PublicContentList() {
    const [t, items] = await Promise.all([
        getTranslator(),
        publicContentReadOnlyRepository.findAll(),
    ]);

    const { internalLinks, pages, referencePages, externalLinks } =
        groupPublicContentItemsByType(items);

    return (
        <PrivatePageLayout
            titleKeyword={str.contentLibrary.publicContent.title}
            action={
                <NkrDropdownMenu
                    align="end"
                    trigger={t(str.contentLibrary.publicContent.add)}
                    triggerClassName="h-11 w-auto gap-1 px-4 text-base bg-orange-500 border-none"
                    triggerLabel={str.contentLibrary.publicContent.add}
                >
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.publicContent.addExternalLink}
                        render={
                            <Link href="/admin/public-content/external-links/create" />
                        }
                    />
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.publicContent.addInternalLink}
                        render={
                            <Link href="/admin/public-content/internal-links/create" />
                        }
                    />
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.publicContent.addPage}
                        render={
                            <Link href="/admin/public-content/pages/create" />
                        }
                    />
                    <NkrDropdownMenuItem
                        label={
                            str.contentLibrary.publicContent.addReferencePage
                        }
                        render={
                            <Link href="/admin/public-content/references/create" />
                        }
                    />
                </NkrDropdownMenu>
            }
        >
            <section className="grid gap-6">
                <PublicContentSection
                    titleKeyword={
                        str.contentLibrary.publicContent.internalResourcesTitle
                    }
                    items={internalLinks}
                    itemHref={(item) =>
                        `/admin/public-content/internal-links/${item.id}`
                    }
                    t={t}
                />
                <PublicContentSection
                    titleKeyword={
                        str.contentLibrary.publicContent
                            .additionalInformationTitle
                    }
                    items={pages}
                    itemHref={(item) =>
                        `/admin/public-content/pages/${item.id}`
                    }
                    t={t}
                />
                <PublicContentSection
                    titleKeyword={
                        str.contentLibrary.publicContent.referencePagesTitle
                    }
                    items={referencePages}
                    itemHref={(item) =>
                        `/admin/public-content/references/${item.id}`
                    }
                    t={t}
                />
                <PublicContentSection
                    titleKeyword={
                        str.contentLibrary.publicContent.externalResourcesTitle
                    }
                    items={externalLinks}
                    itemHref={(item) =>
                        `/admin/public-content/external-links/${item.id}`
                    }
                    t={t}
                />
            </section>
        </PrivatePageLayout>
    );
}

function PublicContentSection({
    titleKeyword,
    items,
    itemHref,
    t,
}: {
    readonly titleKeyword: Keyword;
    readonly items: readonly PublicContentItemListItem[];
    readonly itemHref?: (item: PublicContentItemListItem) => string;
    readonly t: Translator;
}) {
    return (
        <section className="grid gap-y-6 gap-x-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 flex-wrap">
                <h2 className="font-bold">{t(titleKeyword)}</h2>
            </div>

            {items.length === 0 ? (
                <div className="text-slate-500">
                    {t(str.contentLibrary.publicContent.empty)}
                </div>
            ) : (
                <ul className="grid gap-2">
                    {items.map((item) => {
                        const { Icon, colorClassName } =
                            publicContentItemIconByType[item.type];
                        const isFolder =
                            item.type ===
                            PublicContentItemType.InternalFolderLink;
                        const nameContent = (
                            <>
                                <Icon
                                    className={cn(
                                        "size-4 shrink-0",
                                        colorClassName,
                                    )}
                                />
                                {item.name}
                            </>
                        );
                        const href = itemHref?.(item);

                        return (
                            <li
                                key={item.id}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg pr-2",
                                    href && "hover:bg-blacks-50",
                                )}
                            >
                                {href ? (
                                    <Link
                                        className={cn(
                                            "flex flex-1 min-w-0 items-center gap-2 rounded-lg px-3 py-2",
                                            isFolder && "font-semibold",
                                        )}
                                        href={href}
                                    >
                                        {nameContent}
                                    </Link>
                                ) : (
                                    <span
                                        className={cn(
                                            "flex flex-1 min-w-0 items-center gap-2 rounded-lg px-3 py-2",
                                            isFolder && "font-semibold",
                                        )}
                                    >
                                        {nameContent}
                                    </span>
                                )}
                                <div className="w-20 shrink-0">
                                    <VisibilityBadge
                                        isPublic={item.isPublic}
                                        t={t}
                                    />
                                </div>
                                <div className="ml-2 shrink-0">
                                    <PublicContentItemActionsMenu
                                        isPublic={item.isPublic}
                                        previewHref={previewHref(item)}
                                        publicContentItemId={item.id}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

function previewHref(item: PublicContentItemListItem): string | undefined {
    switch (item.type) {
        case PublicContentItemType.Page:
            return `/admin/public-content/pages/${item.id}/preview`;
        case PublicContentItemType.ReferencePage:
            return `/admin/public-content/references/${item.id}/preview`;
        case PublicContentItemType.InternalFolderLink:
        case PublicContentItemType.InternalFileLink:
            return `/admin/public-content/internal-links/${item.id}/preview`;
        case PublicContentItemType.ExternalLink:
            return item.externalUrl ?? undefined;
    }
}

function VisibilityBadge({
    isPublic,
    t,
}: {
    readonly isPublic: boolean;
    readonly t: Translator;
}) {
    return (
        <Badge variant={isPublic ? "success" : "secondary"}>
            {t(
                isPublic
                    ? str.contentLibrary.publicContent.public
                    : str.contentLibrary.publicContent.hidden,
            )}
        </Badge>
    );
}
