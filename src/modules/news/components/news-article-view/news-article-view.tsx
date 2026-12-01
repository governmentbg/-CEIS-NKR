import { notFound } from "next/navigation";

import { formatDateTime } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import PublicPageLayout from "@/components/page/public-page-layout";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";
import { newsBreadcrumbs } from "../news-breadcrumb";
import { NewsArticleViewBody } from "./news-article-view-body";

export async function NewsArticleView({
    newsArticleId,
    isPublicView,
}: {
    readonly newsArticleId: string;
    readonly isPublicView?: boolean;
}) {
    const [t, article] = await Promise.all([
        getTranslator(),
        newsArticleReadOnlyRepository.findDetailsById(newsArticleId),
    ]);

    if (!article || article.isDraft || (isPublicView && !article.isPublic)) {
        notFound();
    }

    const showPublishedAt = article.isPublic && article.publishedAt !== null;
    const showLastEditedAt =
        article.isPublic &&
        article.publishedAt !== null &&
        article.lastEditedAt > article.publishedAt;
    const hasDates = showPublishedAt || showLastEditedAt;
    const breadcrumbs = isPublicView
        ? [...newsBreadcrumbs, { text: article.title }]
        : undefined;

    return (
        <PublicPageLayout title={article.title} breadcrumbs={breadcrumbs}>
            <div className="grid gap-6">
                <div className="grid gap-2">
                    {!article.isPublic && (
                        <NkrMessage
                            description={str.news.view.notPublicWarning}
                            variant="info"
                        />
                    )}
                    {!article.thumbnailImageUrl && hasDates && (
                        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                            {showPublishedAt && (
                                <span>
                                    {t(str.news.view.publishedOn)}:{" "}
                                    {formatDateTime(article.publishedAt)}
                                </span>
                            )}
                            {showLastEditedAt && (
                                <span>
                                    {t(str.news.list.lastEdited)}:{" "}
                                    {formatDateTime(article.lastEditedAt)}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex flex-col gap-6 sm:flex-row">
                    {article.thumbnailImageUrl && (
                        <div className="flex flex-col w-96 shrink-0 gap-4">
                            <div className="flex h-56 items-center justify-center overflow-hidden rounded-xl bg-white">
                                <div
                                    className="size-full bg-cover bg-center"
                                    role="img"
                                    style={{
                                        backgroundImage: `url("${article.thumbnailImageUrl.replaceAll('"', '\\"')}")`,
                                    }}
                                />
                            </div>
                            {hasDates && (
                                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                                    {showPublishedAt && (
                                        <div>
                                            {t(str.news.view.publishedOn)}:{" "}
                                            {formatDateTime(
                                                article.publishedAt,
                                            )}
                                        </div>
                                    )}
                                    {showLastEditedAt && (
                                        <div>
                                            {t(str.news.list.lastEdited)}:{" "}
                                            {formatDateTime(
                                                article.lastEditedAt,
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <NewsArticleViewBody content={article.htmlContent} />
                    </div>
                </div>
            </div>
        </PublicPageLayout>
    );
}
