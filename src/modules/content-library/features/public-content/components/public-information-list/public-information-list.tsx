import Link from "next/link";

import {
    getTranslator,
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { cn } from "@/components/lib/utils";
import PublicPageLayout from "@/components/page/public-page-layout";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { groupPublicContentItemsByType } from "../group-public-content-items-by-type";
import { publicContentItemIconByType } from "../public-content-item-icon";

export async function PublicInformationList() {
    const [t, items] = await Promise.all([
        getTranslator(),
        publicContentReadOnlyRepository.findAllPublic(),
    ]);

    const { internalLinks, pages, referencePages, externalLinks } =
        groupPublicContentItemsByType(items);

    return (
        <PublicPageLayout
            titleKeyword={str.core.nav.information}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.nav.information },
            ]}
        >
            <section className="grid gap-6">
                <PublicInformationSection
                    titleKeyword={null}
                    items={internalLinks}
                    itemHref={(item) =>
                        `/information/internal-links/${item.id}`
                    }
                    t={t}
                />
                <PublicInformationSection
                    titleKeyword={
                        str.contentLibrary.publicContent
                            .additionalInformationTitle
                    }
                    items={pages}
                    itemHref={(item) => `/information/pages/${item.id}`}
                    t={t}
                />
                <PublicInformationSection
                    titleKeyword={
                        str.contentLibrary.publicContent.referencePagesTitle
                    }
                    items={referencePages}
                    itemHref={(item) => `/information/references/${item.id}`}
                    t={t}
                />
                <PublicInformationSection
                    titleKeyword={
                        str.contentLibrary.publicContent.externalResourcesTitle
                    }
                    items={externalLinks}
                    itemHref={(item) => item.externalUrl ?? ""}
                    isExternal
                    t={t}
                />
            </section>
        </PublicPageLayout>
    );
}

function PublicInformationSection({
    titleKeyword,
    items,
    itemHref,
    isExternal,
    t,
}: {
    readonly titleKeyword: Keyword | null;
    readonly items: readonly PublicContentItemListItem[];
    readonly itemHref: (item: PublicContentItemListItem) => string;
    readonly isExternal?: boolean;
    readonly t: Translator;
}) {
    return (
        <section className="grid gap-y-6 gap-x-4">
            {titleKeyword && (
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 flex-wrap">
                    <h2 className="font-bold">{t(titleKeyword)}</h2>
                </div>
            )}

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

                        return (
                            <li
                                key={item.id}
                                className="flex items-center gap-2 rounded-lg pr-2 hover:bg-blacks-50"
                            >
                                <Link
                                    className={cn(
                                        "flex flex-1 min-w-0 items-center gap-2 rounded-lg px-3 py-2",
                                        isFolder && "font-semibold",
                                    )}
                                    href={itemHref(item)}
                                    {...(isExternal
                                        ? {
                                              target: "_blank",
                                              rel: "noopener noreferrer",
                                          }
                                        : {})}
                                >
                                    <Icon
                                        className={cn(
                                            "size-4 shrink-0",
                                            colorClassName,
                                        )}
                                    />
                                    {item.name}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
