import { IconCalendar, IconPhoto } from "@tabler/icons-react";
import Link from "next/link";

import { formatDateTime } from "@/building-blocks/application/format";
import {
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import { NkrPagination } from "@/components/common/nkr-pagination";
import { NkrTableSearch } from "@/components/common/nkr-table-search";
import PublicPageLayout from "@/components/page/public-page-layout";
import type { NewsArticleListItem } from "../../infrastructure/models";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";

const publicNewsFeedPageSize = 12;

export async function PublicNewsList({
    searchParams,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: [],
        pageSize: publicNewsFeedPageSize,
    });

    const [t, result] = await Promise.all([
        getTranslator(),
        newsArticleReadOnlyRepository.findAllPublic(query),
    ]);

    const { pagination } = buildListTableProps(query, result);

    return (
        <PublicPageLayout
            titleKeyword={str.core.nav.news}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.nav.news },
            ]}
        >
            <section className="grid gap-6">
                <NkrTableSearch
                    defaultValue={query.search}
                    placeholder={str.news.feed.searchPlaceholder}
                />
                {result.items.length === 0 ? (
                    <div className="py-12 text-center text-slate-500">
                        {t(str.news.feed.empty)}
                    </div>
                ) : (
                    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map((item) => (
                            <NewsArticleCard key={item.id} item={item} t={t} />
                        ))}
                    </ul>
                )}
                <NkrPagination {...pagination} />
            </section>
        </PublicPageLayout>
    );
}

function NewsArticleCard({
    item,
    t,
}: {
    readonly item: NewsArticleListItem;
    readonly t: Translator;
}) {
    const showLastEditedAt =
        item.publishedAt !== null && item.lastEditedAt > item.publishedAt;

    return (
        <li className="overflow-hidden rounded-xl border border-slate-200 bg-gray-50 transition-colors hover:border-slate-300 hover:bg-gray-100">
            <Link className="flex h-full flex-col" href={`/news/${item.id}`}>
                <div className="flex aspect-video shrink-0 items-center justify-center overflow-hidden bg-white">
                    {item.thumbnailImageUrl ? (
                        <div
                            className="size-full bg-cover bg-center"
                            role="img"
                            style={{
                                backgroundImage: `url("${item.thumbnailImageUrl.replaceAll('"', '\\"')}")`,
                            }}
                        />
                    ) : (
                        <IconPhoto className="size-12 text-slate-300" />
                    )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                    <div
                        className="line-clamp-3 font-medium text-lg"
                        title={item.title}
                    >
                        {item.title}
                    </div>
                    {item.contentText && (
                        <p className="line-clamp-3 text-slate-600 text-sm">
                            {item.contentText}
                        </p>
                    )}
                    <div className="mt-1 flex flex-col gap-0.5">
                        {item.publishedAt && (
                            <div className="flex items-center gap-1 text-slate-400 text-xs">
                                <IconCalendar className="size-3.5 shrink-0" />
                                {t(str.news.view.publishedOn)}:{" "}
                                {formatDateTime(item.publishedAt)}
                            </div>
                        )}
                        {showLastEditedAt && (
                            <div className="flex items-center gap-1 text-slate-400 text-xs">
                                <IconCalendar className="size-3.5 shrink-0" />
                                {t(str.news.list.lastEdited)}:{" "}
                                {formatDateTime(item.lastEditedAt)}
                            </div>
                        )}
                    </div>
                </div>
            </Link>
        </li>
    );
}
