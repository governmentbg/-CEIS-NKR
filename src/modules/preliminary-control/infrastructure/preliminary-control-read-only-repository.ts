import "server-only";

import {
    type OrderByMap,
    type PaginatedResult,
    resolveOrderBy,
    runPaginatedQuery,
} from "@/building-blocks/domain/pagination";
import {
    containsInsensitive,
    getDatabaseClient,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { canDeletePreliminaryControl } from "../domain/can-delete-preliminary-control";
import { ProcedureBatchPreliminaryControlDocumentStatus } from "../domain/procedure-batch-preliminary-control-document-status";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";
import type {
    PreliminaryControlDocumentPdfReference,
    PreliminaryControlDocumentView,
    PreliminaryControlHeader,
    PreliminaryControlListItem,
    PreliminaryControlListQuery,
    PreliminaryControlSortColumn,
} from "./models";

const preliminaryControlOrderBy: OrderByMap<
    PreliminaryControlSortColumn,
    Prisma.ProcedureBatchPreliminaryControlOrderByWithRelationInput[]
> = {
    name: (dir) => [{ name: dir }, { id: dir }],
    createdAt: (dir) => [{ createdAt: dir }, { id: dir }],
};

const newestFirst: Prisma.ProcedureBatchPreliminaryControlOrderByWithRelationInput[] =
    [{ createdAt: "desc" }, { id: "desc" }];

const headerSelect = {
    id: true,
    name: true,
} satisfies Prisma.ProcedureBatchPreliminaryControlSelect;

export const preliminaryControlReadOnlyRepository = {
    async findAll(
        query: PreliminaryControlListQuery,
    ): Promise<PaginatedResult<PreliminaryControlListItem>> {
        const where: Prisma.ProcedureBatchPreliminaryControlWhereInput =
            query.search ? { name: containsInsensitive(query.search) } : {};
        const orderBy = resolveOrderBy(
            preliminaryControlOrderBy,
            newestFirst,
            query.sortBy,
            query.order,
        );

        return runPaginatedQuery(query, {
            countMatching: () =>
                getDatabaseClient().procedureBatchPreliminaryControl.count({
                    where,
                }),
            fetchPage: async (skip, take) => {
                const controls =
                    await getDatabaseClient().procedureBatchPreliminaryControl.findMany(
                        {
                            orderBy,
                            skip,
                            take,
                            where,
                            select: {
                                id: true,
                                name: true,
                                createdAt: true,
                                documents: {
                                    select: {
                                        documentId: true,
                                        generatedAt: true,
                                    },
                                },
                            },
                        },
                    );

                return controls.map((control) => ({
                    id: control.id,
                    name: control.name,
                    createdAt: control.createdAt,
                    lastGeneratedAt: latestGeneratedAt(control.documents),
                    canDelete: canDeletePreliminaryControl(control.documents),
                }));
            },
        });
    },

    async findHeaderById(
        controlId: string,
    ): Promise<PreliminaryControlHeader | null> {
        return getDatabaseClient().procedureBatchPreliminaryControl.findUnique({
            select: headerSelect,
            where: { id: controlId },
        });
    },

    async findDocumentView(
        controlId: string,
        type: ProcedureBatchPreliminaryControlDocumentType,
    ): Promise<PreliminaryControlDocumentView | null> {
        const control =
            await getDatabaseClient().procedureBatchPreliminaryControl.findUnique(
                {
                    where: { id: controlId },
                    select: {
                        ...headerSelect,
                        documents: {
                            where: { type },
                            orderBy: { versionNumber: "desc" },
                            select: {
                                id: true,
                                versionNumber: true,
                                status: true,
                                htmlContent: true,
                                documentId: true,
                                generatedAt: true,
                                updatedAt: true,
                            },
                        },
                    },
                },
            );

        const active = control?.documents.find(
            (document) =>
                document.status ===
                ProcedureBatchPreliminaryControlDocumentStatus.Active,
        );
        if (!control || !active) {
            return null;
        }

        return {
            control: { id: control.id, name: control.name },
            type,
            active: {
                id: active.id,
                updatedAt: active.updatedAt,
                htmlContent: active.htmlContent,
                hasPdf: active.documentId !== null,
            },
            versions: control.documents.map((document) => ({
                id: document.id,
                versionNumber: document.versionNumber,
                status: document.status,
                generatedAt: document.generatedAt,
                hasPdf: document.documentId !== null,
            })),
        };
    },

    async findPdfReference(
        controlId: string,
        versionId: string,
    ): Promise<PreliminaryControlDocumentPdfReference | null> {
        return getDatabaseClient().procedureBatchPreliminaryControlDocument.findFirst(
            {
                select: { documentId: true },
                where: { id: versionId, controlId },
            },
        );
    },
};

function latestGeneratedAt(
    documents: ReadonlyArray<{ readonly generatedAt: Date | null }>,
): Date | null {
    return documents.reduce<Date | null>(
        (latest, { generatedAt }) =>
            generatedAt && (!latest || generatedAt > latest)
                ? generatedAt
                : latest,
        null,
    );
}
