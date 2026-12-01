import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ContentPage } from "../domain/content-page";

export const contentPageRepository = {
    async create(contentPage: ContentPage): Promise<void> {
        await getDatabaseClient().contentPage.create({
            data: {
                id: contentPage.id,
                htmlContent: contentPage.htmlContent,
            } satisfies OmitAuditFields<Prisma.ContentPageUncheckedCreateInput> as Prisma.ContentPageUncheckedCreateInput,
        });
    },

    async update(contentPage: ContentPage): Promise<void> {
        await getDatabaseClient().contentPage.update({
            data: {
                htmlContent: contentPage.htmlContent,
            },
            where: { id: contentPage.id },
        });
    },

    async findById(contentPageId: string): Promise<ContentPage | null> {
        const row = await getDatabaseClient().contentPage.findUnique({
            where: { id: contentPageId },
        });

        return row ? new ContentPage(row) : null;
    },

    async findUnlinkedOlderThan(cutoff: Date): Promise<ContentPage[]> {
        const rows = await getDatabaseClient().contentPage.findMany({
            where: {
                publicContentItem: null,
                createdAt: { lt: cutoff },
            },
        });

        return rows.map((row) => new ContentPage(row));
    },

    async findAllLinked(): Promise<ContentPage[]> {
        const rows = await getDatabaseClient().contentPage.findMany({
            where: { NOT: { publicContentItem: null } },
        });

        return rows.map((row) => new ContentPage(row));
    },

    // Deletes the row only if it is still unlinked at the moment of the
    // write, so a page that gets linked after the caller's earlier read
    // cannot be deleted out from under a newly created PublicContentItem.
    async deleteIfUnlinked(contentPageId: string): Promise<boolean> {
        const { count } = await getDatabaseClient().contentPage.deleteMany({
            where: { id: contentPageId, publicContentItem: null },
        });

        return count > 0;
    },

    // Locks the row for the rest of the caller's transaction, so a concurrent
    // save cannot commit a new htmlContent reference while that transaction
    // is deciding what's still safe to delete. Returns null if the page no
    // longer exists.
    async lockHtmlContentById(contentPageId: string): Promise<string | null> {
        const rows = await getDatabaseClient().$queryRaw<
            { htmlContent: string }[]
        >`SELECT "htmlContent" FROM "content_page" WHERE "id" = ${contentPageId}::uuid FOR UPDATE`;

        return rows[0]?.htmlContent ?? null;
    },
};
