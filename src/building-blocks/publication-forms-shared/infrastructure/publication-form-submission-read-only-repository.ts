import "server-only";

import { getDatabaseClient } from "../../infrastructure/database";
import {
    type PublicationFormAnswers,
    parsePublicationFormAnswers,
} from "../domain/publication-form-answers";
import { PublicationFormSubmissionStatus } from "../domain/publication-form-submission-status";
import type { PublicationFormValidationReport } from "../domain/publication-form-validation";

export interface PublicationFormSubmissionView {
    readonly id: string;
    readonly attempt: number;
    readonly status: PublicationFormSubmissionStatus;
    readonly validationReport: PublicationFormValidationReport | null;
    readonly externalPublicationNumber: string | null;
    readonly createdAt: Date;
}

// What the published notice actually was. `serializedOutput` is the exact
// notice artifact handed to the publisher — non-null for a provider that
// serializes one — and is what the published notice document is rendered from;
// `submittedAnswers` is the snapshot behind it, for a provider that transmits
// no artifact of its own.
export interface PublishedNoticeArtifact {
    // The schema version the notice was actually submitted under, which is what
    // a document rendered from the answers must be laid out against — the form
    // may have been migrated to a newer one since.
    readonly providerVersion: string;
    readonly serializedOutput: string | null;
    readonly submittedAnswers: PublicationFormAnswers;
}

export interface PublishedNoticeReference {
    // BT-701, read back from the submitted notice XML at submit time.
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
}

export const publicationFormSubmissionReadOnlyRepository = {
    async findByFormId(
        publicationFormId: string,
    ): Promise<PublicationFormSubmissionView[]> {
        const rows =
            await getDatabaseClient().publicationFormSubmission.findMany({
                where: { publicationFormId },
                orderBy: { attempt: "desc" },
                select: {
                    id: true,
                    attempt: true,
                    status: true,
                    validationReport: true,
                    externalPublicationNumber: true,
                    createdAt: true,
                },
            });

        return rows.map((row) => ({
            ...row,
            validationReport:
                (row.validationReport as unknown as PublicationFormValidationReport | null) ??
                null,
        }));
    },

    // The published notice's TED identity, read off its latest published attempt.
    // Used to reference a notice from a later corrigendum when the link row has
    // not (yet) stamped the identity — e.g. notices published before that stamp
    // existed.
    async findPublishedNoticeReference(
        publicationFormId: string,
    ): Promise<PublishedNoticeReference | null> {
        const row =
            await getDatabaseClient().publicationFormSubmission.findFirst({
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Published,
                },
                orderBy: { attempt: "desc" },
                select: {
                    externalId: true,
                    externalPublicationNumber: true,
                },
            });

        if (!row) {
            return null;
        }

        return {
            noticeIdentifier: row.externalId,
            publicationNumber: row.externalPublicationNumber,
        };
    },

    // The notice as published, read off the latest published attempt. The
    // published notice document renders this rather than the form's answers:
    // the answers are a description of the notice, while this is the notice.
    async findPublishedNoticeArtifact(
        publicationFormId: string,
    ): Promise<PublishedNoticeArtifact | null> {
        const row =
            await getDatabaseClient().publicationFormSubmission.findFirst({
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Published,
                },
                orderBy: { attempt: "desc" },
                select: {
                    providerVersion: true,
                    serializedOutput: true,
                    submittedAnswers: true,
                },
            });

        if (!row) {
            return null;
        }

        const submittedAnswers = parsePublicationFormAnswers(
            row.submittedAnswers,
        );

        if (!submittedAnswers) {
            return null;
        }

        return {
            providerVersion: row.providerVersion,
            serializedOutput: row.serializedOutput,
            submittedAnswers,
        };
    },
};
