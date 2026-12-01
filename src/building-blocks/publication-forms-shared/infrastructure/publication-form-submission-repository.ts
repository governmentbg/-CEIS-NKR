import "server-only";

import { Prisma } from "@/generated/prisma/client";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "../../infrastructure/database";
import type { PublicationFormAnswers } from "../domain/publication-form-answers";
import type { PublicationFormKind } from "../domain/publication-form-kind";
import { PublicationFormSubmission } from "../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../domain/publication-form-submission-status";
import type { PublicationFormValidationReport } from "../domain/publication-form-validation";

type PublicationFormSubmissionRow = Prisma.PublicationFormSubmissionGetPayload<
    NonNullable<unknown>
>;

function toJsonOrNull(
    value: unknown,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    return value === null || value === undefined
        ? Prisma.DbNull
        : (value as Prisma.InputJsonValue);
}

function toDomain(
    row: PublicationFormSubmissionRow,
): PublicationFormSubmission {
    return new PublicationFormSubmission({
        ...row,
        submittedAnswers:
            row.submittedAnswers as unknown as PublicationFormAnswers,
        validationReport:
            (row.validationReport as unknown as PublicationFormValidationReport | null) ??
            null,
        providerResponse: row.providerResponse ?? null,
    });
}

export const publicationFormSubmissionRepository = {
    async create(
        submission: PublicationFormSubmission,
    ): Promise<PublicationFormSubmission> {
        const row = await getDatabaseClient().publicationFormSubmission.create({
            data: {
                id: submission.id,
                publicationFormId: submission.publicationFormId,
                attempt: submission.attempt,
                status: submission.status,
                providerVersion: submission.providerVersion,
                noticeAuthorEmail: submission.noticeAuthorEmail,
                submittedAnswers:
                    submission.submittedAnswers as unknown as Prisma.InputJsonValue,
                validationReport: toJsonOrNull(submission.validationReport),
                serializedOutput: submission.serializedOutput,
                externalId: submission.externalId,
                providerResponse: toJsonOrNull(submission.providerResponse),
                externalPublicationNumber: submission.externalPublicationNumber,
                publishedAt: submission.publishedAt,
            } satisfies OmitAuditFields<Prisma.PublicationFormSubmissionUncheckedCreateInput> as Prisma.PublicationFormSubmissionUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(
        submission: PublicationFormSubmission,
    ): Promise<PublicationFormSubmission> {
        const row = await getDatabaseClient().publicationFormSubmission.update({
            data: {
                status: submission.status,
                validationReport: toJsonOrNull(submission.validationReport),
                serializedOutput: submission.serializedOutput,
                externalId: submission.externalId,
                providerResponse: toJsonOrNull(submission.providerResponse),
                externalPublicationNumber: submission.externalPublicationNumber,
                publishedAt: submission.publishedAt,
            },
            where: { id: submission.id },
        });

        return toDomain(row);
    },

    async findById(id: string): Promise<PublicationFormSubmission | null> {
        const row =
            await getDatabaseClient().publicationFormSubmission.findUnique({
                where: { id },
            });

        return row ? toDomain(row) : null;
    },

    // The publication-check worker's work list: attempts awaiting an external
    // publication decision, limited to the form kinds whose provider can
    // actually be asked (BG forms are terminal at `submitted`). Oldest first,
    // capped at `limit` per sweep; the rest wait for the next run.
    // `publicationFormIds` narrows the scan to specific forms (integration tests
    // isolate their own forms); production passes none and scans every form.
    async findManyByStatusAndFormKinds(
        status: PublicationFormSubmissionStatus,
        kinds: readonly PublicationFormKind[],
        limit: number,
        publicationFormIds?: readonly string[],
    ): Promise<PublicationFormSubmission[]> {
        const rows =
            await getDatabaseClient().publicationFormSubmission.findMany({
                where: {
                    status,
                    publicationForm: { kind: { in: [...kinds] } },
                    ...(publicationFormIds
                        ? { publicationFormId: { in: [...publicationFormIds] } }
                        : {}),
                },
                orderBy: { createdAt: "asc" },
                take: limit,
            });

        return rows.map(toDomain);
    },

    // The one live attempt of a form whose publication an officer confirms.
    // Submitted is not terminal for such a form — it is where the notice parks
    // until a person acts — so there is at most one such row per form, and the
    // newest is the attempt the officer is answering for.
    async findSubmittedByFormId(
        publicationFormId: string,
    ): Promise<PublicationFormSubmission | null> {
        const row =
            await getDatabaseClient().publicationFormSubmission.findFirst({
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Submitted,
                },
                orderBy: { attempt: "desc" },
            });

        return row ? toDomain(row) : null;
    },

    async findLatestAttempt(publicationFormId: string): Promise<number> {
        const row =
            await getDatabaseClient().publicationFormSubmission.findFirst({
                where: { publicationFormId },
                orderBy: { attempt: "desc" },
                select: { attempt: true },
            });

        return row?.attempt ?? 0;
    },

    async deleteAllForForm(publicationFormId: string): Promise<void> {
        const client = getDatabaseClient();

        const submissions = await client.publicationFormSubmission.findMany({
            select: { id: true },
            where: { publicationFormId },
        });

        for (const submission of submissions) {
            await client.publicationFormSubmission.delete({
                where: { id: submission.id },
            });
        }
    },
};
