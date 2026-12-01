import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { NewsArticleForm } from "@/modules/news";

const createNewsPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.news.create.title);
}

export default async function CreateNewsArticlePage() {
    await authorizationService.requirePermissions({
        permissions: createNewsPermission,
    });

    return <NewsArticleForm />;
}
