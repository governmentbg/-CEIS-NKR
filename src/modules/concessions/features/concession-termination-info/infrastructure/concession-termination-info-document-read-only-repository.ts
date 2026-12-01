import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ConcessionTerminationInfoDocumentStatus } from "../domain/concession-termination-info-document-status";

export type ConcessionTerminationInfoDocumentReference = {
    readonly id: string;
    readonly concessionTerminationInfoId: string;
    readonly documentId: string;
};

export type ConcessionTerminationInfoDocumentListItem = {
    readonly id: string;
    readonly status: ConcessionTerminationInfoDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export const concessionTerminationInfoDocumentReadOnlyRepository = {
    async findReferenceById(
        id: string,
    ): Promise<ConcessionTerminationInfoDocumentReference | null> {
        return getDatabaseClient().concessionTerminationInfoDocument.findUnique(
            {
                where: { id },
                select: {
                    id: true,
                    concessionTerminationInfoId: true,
                    documentId: true,
                },
            },
        );
    },

    async findAllByTerminationInfoId(
        concessionTerminationInfoId: string,
    ): Promise<ConcessionTerminationInfoDocumentListItem[]> {
        const rows =
            await getDatabaseClient().concessionTerminationInfoDocument.findMany(
                {
                    where: { concessionTerminationInfoId },
                    select: {
                        id: true,
                        status: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                    orderBy: { createdAt: "desc" },
                },
            );

        return rows.map((row) => ({
            ...row,
            status: row.status as ConcessionTerminationInfoDocumentStatus,
        }));
    },
};
