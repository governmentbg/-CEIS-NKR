import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "../../infrastructure/database";
import { Document } from "../domain/document";

export const documentRepository = {
    async create(document: Document): Promise<void> {
        await getDatabaseClient().document.create({
            data: {
                id: document.id,
                name: document.name,
                cloudName: document.cloudName,
                bucket: document.bucket,
                contentType: document.contentType,
                extension: document.extension,
                size: document.size,
                sha256Hash: document.sha256Hash,
                scopeId: document.scopeId,
            } satisfies OmitAuditFields<Prisma.DocumentCreateInput> as Prisma.DocumentCreateInput,
        });
    },

    async updateName(documentId: string, name: string): Promise<void> {
        await getDatabaseClient().document.update({
            data: { name },
            where: { id: documentId },
        });
    },

    async findById(id: string): Promise<Document | null> {
        const row = await getDatabaseClient().document.findUnique({
            where: {
                id,
            },
        });

        return row ? new Document(row) : null;
    },

    async findSizesByIds(ids: readonly string[]): Promise<Map<string, number>> {
        if (ids.length === 0) {
            return new Map();
        }

        const rows = await getDatabaseClient().document.findMany({
            select: { id: true, size: true },
            where: { id: { in: [...ids] } },
        });

        return new Map(rows.map((row) => [row.id, row.size]));
    },

    async findNameAndScopeById(
        id: string,
    ): Promise<{ name: string; scopeId: string | null } | null> {
        return getDatabaseClient().document.findUnique({
            select: { name: true, scopeId: true },
            where: { id },
        });
    },

    async findIdsByScopeId(
        scopeId: string,
        olderThan?: Date,
    ): Promise<string[]> {
        const rows = await getDatabaseClient().document.findMany({
            select: { id: true },
            where: {
                scopeId,
                ...(olderThan ? { createdAt: { lte: olderThan } } : {}),
            },
        });

        return rows.map((row) => row.id);
    },

    async existsByBucketAndCloudName(
        bucket: string,
        cloudName: string,
    ): Promise<boolean> {
        const row = await getDatabaseClient().document.findFirst({
            select: { id: true },
            where: { bucket, cloudName },
        });

        return row !== null;
    },

    async delete(document: Document): Promise<void> {
        await getDatabaseClient().document.delete({
            where: {
                id: document.id,
            },
        });
    },
};
