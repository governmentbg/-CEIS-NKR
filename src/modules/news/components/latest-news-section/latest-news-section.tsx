import Link from "next/link";

import { formatDate } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { Button } from "@/components/ui/button";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";

const latestNewsCount = 5;

export async function LatestNewsSection() {
    const [t, items] = await Promise.all([
        getTranslator(),
        newsArticleReadOnlyRepository.findLatestPublic(latestNewsCount),
    ]);

    if (items.length === 0) {
        return null;
    }

    return (
        <section className="bg-blacks-50">
            <div className="mx-auto grid max-w-7xl gap-6 px-3 py-6 sm:px-6 sm:py-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-semibold text-blue-900 text-xl">
                        {t(str.news.landing.title)}
                    </h2>
                    <Button
                        color="blue"
                        nativeButton={false}
                        render={<Link href="/news" />}
                    >
                        {t(str.news.landing.viewAll)}
                    </Button>
                </div>
                <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {items.map((item) => (
                        <li key={item.id}>
                            <Link
                                className="flex h-full flex-col gap-2"
                                href={`/news/${item.id}`}
                            >
                                <span
                                    className="line-clamp-4 font-medium text-blue-900 text-sm hover:underline"
                                    title={item.title}
                                >
                                    {item.title}
                                </span>
                                {item.publishedAt && (
                                    <span className="text-slate-400 text-xs">
                                        {formatDate(item.publishedAt)}
                                    </span>
                                )}
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
