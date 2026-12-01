import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ProcedureStatus } from "../domain/procedure-status";
import { SignedDecisionKind } from "../domain/signed-decision-kind";

const signedStatus = "SIGNED";

export type PublicSignedDecisionDownloadTarget = {
    readonly procedureId: string;
    readonly procedureStatus: ProcedureStatus;
    /** An amendment working copy is unpublished, so its decisions stay private. */
    readonly isAmendmentWorkingCopy: boolean;
    readonly documentId: string;
};

const procedureSelect = {
    select: { id: true, status: true, amendmentOfProcedureId: true },
} as const;

type DecisionRow = {
    readonly status: string;
    readonly procedure: {
        readonly id: string;
        readonly status: string;
        readonly amendmentOfProcedureId: string | null;
    };
};

/**
 * A signed decision is downloadable only once the concedent has signed it and
 * uploaded the signed file. The two decisions whose signed-document column
 * carries no foreign key can hold an id no document answers to; that resolves to
 * a failed presign rather than being detected here.
 */
function toDownloadTarget(
    row: DecisionRow | null,
    signedDocumentId: string | null,
): PublicSignedDecisionDownloadTarget | null {
    if (row?.status !== signedStatus || signedDocumentId === null) {
        return null;
    }

    return {
        procedureId: row.procedure.id,
        procedureStatus: row.procedure.status as ProcedureStatus,
        isAmendmentWorkingCopy: row.procedure.amendmentOfProcedureId !== null,
        documentId: signedDocumentId,
    };
}

export const publicSignedDecisionReadOnlyRepository = {
    async findSignedDecisionDownloadTarget({
        kind,
        decisionId,
    }: {
        readonly kind: SignedDecisionKind;
        readonly decisionId: string;
    }): Promise<PublicSignedDecisionDownloadTarget | null> {
        const database = getDatabaseClient();

        switch (kind) {
            case SignedDecisionKind.Opening: {
                const row = await database.openingDecision.findUnique({
                    where: { id: decisionId },
                    select: {
                        status: true,
                        signedOpeningDecisionDocumentId: true,
                        procedure: procedureSelect,
                    },
                });

                return toDownloadTarget(
                    row,
                    row?.signedOpeningDecisionDocumentId ?? null,
                );
            }
            case SignedDecisionKind.Amendment: {
                const row = await database.amendmentDecision.findUnique({
                    where: { id: decisionId },
                    select: {
                        status: true,
                        signedAmendmentDecisionDocumentId: true,
                        procedure: procedureSelect,
                    },
                });

                return toDownloadTarget(
                    row,
                    row?.signedAmendmentDecisionDocumentId ?? null,
                );
            }
            // Both award decisions live in one table, and the id is what
            // resolves the row: the kind only labels the link the public page
            // built it from.
            case SignedDecisionKind.ConcessionaireSelection:
            case SignedDecisionKind.SecondRankConcessionaireSelection: {
                const row =
                    await database.concessionaireSelectionDecision.findUnique({
                        where: { id: decisionId },
                        select: {
                            status: true,
                            signedDocumentId: true,
                            procedure: procedureSelect,
                        },
                    });

                return toDownloadTarget(row, row?.signedDocumentId ?? null);
            }
            case SignedDecisionKind.Termination: {
                const row = await database.terminationDecision.findUnique({
                    where: { id: decisionId },
                    select: {
                        status: true,
                        signedTerminationDecisionDocumentId: true,
                        procedure: procedureSelect,
                    },
                });

                return toDownloadTarget(
                    row,
                    row?.signedTerminationDecisionDocumentId ?? null,
                );
            }
        }
    },
};
