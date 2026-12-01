import {
    buildEntityPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getNewsArticleTitleById, NewsArticleView } from "@/modules/news";

const viewNewsPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ newsArticleId: string }>;
}>) {
    // The page authorizes too, but Next runs generateMetadata independently:
    // without this an unauthorized request gets a non-public headline in the
    // title.
    await authorizationService.requirePermissions({
        permissions: viewNewsPermission,
    });

    const { newsArticleId } = await params;

    return buildEntityPageMetadata(
        await getNewsArticleTitleById(newsArticleId),
        str.news.list.title,
    );
}

export default async function PreviewNewsArticlePage({
    params,
}: Readonly<{
    params: Promise<{ newsArticleId: string }>;
}>) {
    await authorizationService.requirePermissions({
        permissions: viewNewsPermission,
    });

    const { newsArticleId } = await params;

    return <NewsArticleView newsArticleId={newsArticleId} />;
}
