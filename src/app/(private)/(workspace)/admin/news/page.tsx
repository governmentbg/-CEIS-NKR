import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { NewsArticleList } from "@/modules/news";

const viewNewsPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.news.list.title);
}

export default async function AdminNewsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: viewNewsPermission,
    });

    const resolvedSearchParams = toSingleValueSearchParams(await searchParams);

    return <NewsArticleList searchParams={resolvedSearchParams} />;
}
