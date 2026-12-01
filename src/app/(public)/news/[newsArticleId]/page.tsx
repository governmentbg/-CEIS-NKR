import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { getNewsArticleTitleById, NewsArticleView } from "@/modules/news";

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ newsArticleId: string }>;
}>) {
    const { newsArticleId } = await params;

    return buildEntityPageMetadata(
        await getNewsArticleTitleById(newsArticleId, {
            isPublicView: true,
        }),
        str.core.nav.news,
    );
}

export default async function NewsArticlePage({
    params,
}: Readonly<{
    params: Promise<{ newsArticleId: string }>;
}>) {
    const { newsArticleId } = await params;

    return <NewsArticleView newsArticleId={newsArticleId} isPublicView />;
}
