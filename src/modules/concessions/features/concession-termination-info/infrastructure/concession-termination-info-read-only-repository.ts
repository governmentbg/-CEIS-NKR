import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ConcessionStatus } from "../../concession";
import type { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";

export type ConcessionTerminationInfoPublicDownloadTarget = {
    readonly status: ConcessionTerminationInfoStatus;
    readonly signedDocumentId: string | null;
    readonly concessionStatus: ConcessionStatus;
    readonly concessionPublicationNumber: string | null;
    readonly isAmendmentWorkingCopy: boolean;
};

export const concessionTerminationInfoReadOnlyRepository = {
    async findPublicDownloadTargetById(
        id: string,
    ): Promise<ConcessionTerminationInfoPublicDownloadTarget | null> {
        const row =
            await getDatabaseClient().concessionTerminationInfo.findUnique({
                where: { id },
                select: {
                    status: true,
                    signedDocumentId: true,
                    concession: {
                        select: {
                            status: true,
                            publicationNumber: true,
                            amendmentOfConcessionId: true,
                        },
                    },
                },
            });

        if (!row) {
            return null;
        }

        return {
            status: row.status as ConcessionTerminationInfoStatus,
            signedDocumentId: row.signedDocumentId,
            concessionStatus: row.concession.status as ConcessionStatus,
            concessionPublicationNumber: row.concession.publicationNumber,
            isAmendmentWorkingCopy:
                row.concession.amendmentOfConcessionId !== null,
        };
    },
};
