import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import { PublicNewsList } from "@/modules/news";

export function generateMetadata() {
    return buildPageMetadata(str.core.nav.news);
}

export default async function NewsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const resolvedSearchParams = toSingleValueSearchParams(await searchParams);

    return <PublicNewsList searchParams={resolvedSearchParams} />;
}
