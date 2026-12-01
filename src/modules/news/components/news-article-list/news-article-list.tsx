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
import PrivatePageLayout from "@/components/page/private-page-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { NewsArticleListItem } from "../../infrastructure/models";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";
import { NewsArticleActionsMenu } from "./news-article-actions-menu";

export async function NewsArticleList({
    searchParams,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({ searchParams, sortableColumns: [] });

    const [t, result] = await Promise.all([
        getTranslator(),
        newsArticleReadOnlyRepository.findAll(query),
    ]);

    const { pagination } = buildListTableProps(query, result);

    return (
        <PrivatePageLayout
            titleKeyword={str.news.list.title}
            action={
                <Button
                    color="orange"
                    nativeButton={false}
                    render={<Link href="/admin/news/create" />}
                >
                    {t(str.news.list.createButton)}
                </Button>
            }
        >
            <section className="grid gap-4">
                <NkrTableSearch defaultValue={query.search} />
                {result.items.length === 0 ? (
                    <div className="text-slate-500">
                        {t(str.news.list.empty)}
                    </div>
                ) : (
                    <ul className="grid grid-cols-1 gap-3">
                        {result.items.map((item) => (
                            <NewsArticleListItemRow
                                key={item.id}
                                item={item}
                                t={t}
                            />
                        ))}
                    </ul>
                )}
                <NkrPagination {...pagination} />
            </section>
        </PrivatePageLayout>
    );
}

function NewsArticleListItemRow({
    item,
    t,
}: {
    readonly item: NewsArticleListItem;
    readonly t: Translator;
}) {
    return (
        <li className="flex items-stretch rounded-xl border border-slate-200 bg-gray-50 transition-colors hover:border-slate-300 hover:bg-gray-100">
            <Link
                aria-label={t(str.news.list.editAriaLabel, {
                    title: item.title,
                })}
                className="flex min-w-0 flex-1 items-start"
                href={`/admin/news/${item.id}`}
            >
                <div className="flex h-full min-h-36 w-64 shrink-0 items-center justify-center overflow-hidden rounded-l-xl bg-white">
                    {item.thumbnailImageUrl ? (
                        <div
                            className="size-full bg-cover bg-center"
                            role="img"
                            style={{
                                backgroundImage: `url("${item.thumbnailImageUrl.replaceAll('"', '\\"')}")`,
                            }}
                        />
                    ) : (
                        <IconPhoto className="size-10 text-slate-300" />
                    )}
                </div>
                <div className="min-w-0 flex-1 p-4">
                    <div
                        className="line-clamp-3 wrap-break-word font-medium text-2xl"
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
                        <div className="flex items-center gap-1 text-slate-400 text-xs">
                            <IconCalendar className="size-3.5 shrink-0" />
                            {t(str.news.list.lastEdited)}:{" "}
                            {formatDateTime(item.lastEditedAt)}
                        </div>
                        {item.isPublic && item.publishedAt && (
                            <div className="flex items-center gap-1 text-slate-400 text-xs">
                                <IconCalendar className="size-3.5 shrink-0" />
                                {t(str.news.list.lastPublished)}:{" "}
                                {formatDateTime(item.publishedAt)}
                            </div>
                        )}
                    </div>
                </div>
            </Link>
            <div className="flex shrink-0 gap-3 p-4">
                <Badge variant={item.isPublic ? "success" : "secondary"}>
                    {t(
                        item.isPublic
                            ? str.news.list.public
                            : str.news.list.hidden,
                    )}
                </Badge>
                <NewsArticleActionsMenu
                    isPublic={item.isPublic}
                    newsArticleId={item.id}
                    previewHref={`/admin/news/${item.id}/preview`}
                />
            </div>
        </li>
    );
}
