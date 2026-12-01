import { notFound } from "next/navigation";
import { str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";
import { NewsArticleFormClient } from "./news-article-form-client";

export async function NewsArticleForm({
    newsArticleId,
}: {
    readonly newsArticleId?: string;
} = {}) {
    if (!newsArticleId) {
        const breadcrumbs: NkrBreadcrumbItem[] = [
            { href: "/admin/news", label: str.news.list.title },
            { label: str.news.create.title },
        ];

        return (
            <PrivatePageLayout
                breadcrumbs={breadcrumbs}
                titleKeyword={str.news.create.title}
            >
                <NewsArticleFormClient />
            </PrivatePageLayout>
        );
    }

    const article =
        await newsArticleReadOnlyRepository.findDetailsById(newsArticleId);
    if (!article || article.isDraft) {
        notFound();
    }

    const breadcrumbs: NkrBreadcrumbItem[] = [
        { href: "/admin/news", label: str.news.list.title },
        { label: str.news.update.title },
    ];

    return (
        <PrivatePageLayout
            breadcrumbs={breadcrumbs}
            titleKeyword={str.news.update.title}
        >
            <NewsArticleFormClient
                initialHtmlContent={article.htmlContent}
                initialIsPublic={article.isPublic}
                initialThumbnailImageId={article.thumbnailImageId}
                initialThumbnailImageUrl={article.thumbnailImageUrl}
                initialTitle={article.title}
                newsArticleId={article.id}
            />
        </PrivatePageLayout>
    );
}
