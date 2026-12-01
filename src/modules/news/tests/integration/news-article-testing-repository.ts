import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for news integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

export const newsArticleTestingRepository = {
    findById(id: string) {
        return prisma.newsArticle.findUnique({ where: { id } });
    },

    // Publishing through the Server Action stamps publishedAt with the current
    // time, so two articles created in the same test can share a millisecond
    // and make ordering assertions depend on the random id tiebreak. Ordering
    // tests set the timestamps apart explicitly instead.
    setPublishedAt(id: string, publishedAt: Date) {
        return prisma.newsArticle.update({
            data: { publishedAt },
            where: { id },
        });
    },
};
