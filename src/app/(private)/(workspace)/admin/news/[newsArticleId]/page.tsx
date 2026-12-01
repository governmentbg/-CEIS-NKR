import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { NewsArticleForm } from "@/modules/news";

const updateNewsPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.news.update.title);
}

export default async function EditNewsArticlePage({
    params,
}: Readonly<{
    params: Promise<{ newsArticleId: string }>;
}>) {
    await authorizationService.requirePermissions({
        permissions: updateNewsPermission,
    });

    const { newsArticleId } = await params;

    return <NewsArticleForm newsArticleId={newsArticleId} />;
}
