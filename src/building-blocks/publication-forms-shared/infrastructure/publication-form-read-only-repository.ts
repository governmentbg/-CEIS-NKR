import "server-only";

import { getDatabaseClient } from "../../infrastructure/database";
import type { PublicationFormAnswers } from "../domain/publication-form-answers";
import type { PublicationFormKind } from "../domain/publication-form-kind";
import { PublicationFormStatus } from "../domain/publication-form-status";
import { PublicationFormSubmissionStatus } from "../domain/publication-form-submission-status";

export interface PublicationFormView {
    readonly id: string;
    readonly formKey: string;
    readonly kind: PublicationFormKind;
    readonly providerVersion: string;
    readonly status: PublicationFormStatus;
    readonly answers: PublicationFormAnswers;
    readonly exportedDocumentId: string | null;
    readonly isMigrated: boolean;
}

export const publicationFormReadOnlyRepository = {
    async findById(id: string): Promise<PublicationFormView | null> {
        const row = await getDatabaseClient().publicationForm.findUnique({
            where: { id },
            select: {
                id: true,
                formKey: true,
                kind: true,
                providerVersion: true,
                status: true,
                answers: true,
                exportedDocumentId: true,
                isMigrated: true,
            },
        });

        if (!row) {
            return null;
        }

        return {
            ...row,
            answers: row.answers as unknown as PublicationFormAnswers,
        };
    },

    async findStatusById(id: string): Promise<PublicationFormStatus | null> {
        const row = await getDatabaseClient().publicationForm.findUnique({
            where: { id },
            select: { status: true },
        });

        return row?.status ?? null;
    },

    async isMigratedById(id: string): Promise<boolean> {
        const row = await getDatabaseClient().publicationForm.findUnique({
            where: { id },
            select: { isMigrated: true },
        });

        return row?.isMigrated ?? false;
    },

    // The backstop sweep's work list: published forms that never acquired their
    // document. A form with no published submission is excluded rather than
    // returned and rejected downstream — there is nothing to render it from, so
    // enqueueing it would fail on every sweep forever. A migrated form is
    // excluded too: its PDF is supplied by the migration, never rendered here.
    //
    // Forms belong to whichever module created them and this table carries no
    // link back to one, so a caller names the form keys it owns and the filter
    // is applied here, before `limit`. Filtering after the page instead would
    // spend a caller's whole page budget on another module's backlog and, since
    // each sweep restarts from the first page, leave its own forms behind that
    // backlog unswept on every run. `afterPublicationFormId` continues from the
    // last id of the previous page.
    async findPublishedIdsMissingExportedDocument(
        formKeys: readonly string[],
        limit: number,
        afterPublicationFormId?: string,
    ): Promise<string[]> {
        const rows = await getDatabaseClient().publicationForm.findMany({
            where: {
                formKey: { in: [...formKeys] },
                status: PublicationFormStatus.Published,
                exportedDocumentId: null,
                isMigrated: false,
                submissions: {
                    some: { status: PublicationFormSubmissionStatus.Published },
                },
            },
            orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
            take: limit,
            ...(afterPublicationFormId
                ? { cursor: { id: afterPublicationFormId }, skip: 1 }
                : {}),
            select: { id: true },
        });

        return rows.map((row) => row.id);
    },
};
