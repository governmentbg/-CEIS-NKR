import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { OpeningDecisionDocumentStatus } from "../domain/opening-decision-document-status";
import type { OpeningDecisionDocumentType } from "../domain/opening-decision-document-type";

export type OpeningDecisionDocumentReference = {
    readonly id: string;
    readonly openingDecisionId: string;
    readonly type: OpeningDecisionDocumentType;
    readonly documentId: string;
    readonly publicationDocumentId: string | null;
};

export type OpeningDecisionDocumentListItem = {
    readonly id: string;
    readonly type: OpeningDecisionDocumentType;
    readonly status: OpeningDecisionDocumentStatus;
    readonly documentId: string;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

const referenceSelect = {
    id: true,
    openingDecisionId: true,
    type: true,
    documentId: true,
    publicationDocumentId: true,
} as const;

type OpeningDecisionDocumentReferenceRow = Omit<
    OpeningDecisionDocumentReference,
    "type"
> & {
    readonly type: string;
};

function toReference(
    row: OpeningDecisionDocumentReferenceRow | null,
): OpeningDecisionDocumentReference | null {
    if (!row) {
        return null;
    }

    return {
        ...row,
        type: row.type as OpeningDecisionDocumentType,
    };
}

export const openingDecisionDocumentReadOnlyRepository = {
    async findReferenceById(
        id: string,
    ): Promise<OpeningDecisionDocumentReference | null> {
        return toReference(
            await getDatabaseClient().openingDecisionDocument.findUnique({
                where: { id },
                select: referenceSelect,
            }),
        );
    },

    async findActiveReferenceByType(
        openingDecisionId: string,
        type: OpeningDecisionDocumentType,
    ): Promise<OpeningDecisionDocumentReference | null> {
        return toReference(
            await getDatabaseClient().openingDecisionDocument.findFirst({
                where: {
                    openingDecisionId,
                    type,
                    status: OpeningDecisionDocumentStatus.Active,
                },
                select: referenceSelect,
            }),
        );
    },

    async findAllByOpeningDecisionId(
        openingDecisionId: string,
    ): Promise<OpeningDecisionDocumentListItem[]> {
        const rows = await getDatabaseClient().openingDecisionDocument.findMany(
            {
                where: { openingDecisionId },
                select: {
                    id: true,
                    type: true,
                    status: true,
                    documentId: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: { createdAt: "desc" },
            },
        );

        return rows.map((row) => ({
            id: row.id,
            type: row.type as OpeningDecisionDocumentType,
            status: row.status as OpeningDecisionDocumentStatus,
            documentId: row.documentId,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }));
    },
};
