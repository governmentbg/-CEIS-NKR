import { createUuid } from "@/building-blocks/domain/ids";
import {
    type OmitAuditFields,
    prisma,
} from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
} from "@/building-blocks/publication-forms-shared";
import type { Prisma } from "@/generated/prisma/client";

import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

// Direct database reads for amendment-decision integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

export const amendmentDecisionTestingRepository = {
    findById(id: string) {
        return prisma.amendmentDecision.findUnique({ where: { id } });
    },
    // A procedure holds many decisions once applied amendments move theirs onto
    // it, so the most recently created one is the current decision.
    findByProcedureId(procedureId: string) {
        return prisma.amendmentDecision.findFirst({
            where: { procedureId },
            orderBy: { createdAt: "desc" },
        });
    },
    findAllByProcedureId(procedureId: string) {
        return prisma.amendmentDecision.findMany({
            where: { procedureId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentsByAmendmentDecisionId(amendmentDecisionId: string) {
        return prisma.amendmentDecisionDocument.findMany({
            where: { amendmentDecisionId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
    async findPublicationFormByProcedureId(procedureId: string) {
        const link = await prisma.procedurePublication.findFirst({
            where: { procedureId },
            select: { publicationFormId: true },
        });

        if (!link) {
            return null;
        }

        return prisma.publicationForm.findUnique({
            where: { id: link.publicationFormId },
        });
    },
    // Reaching a published notice through the Server Actions needs the full
    // publication hand-over, which the publish specs cover; specs that only need
    // a published notice to read back set the outcome directly.
    async markPublicationFormPublished(
        publicationFormId: string,
        exportedDocumentId: string,
    ) {
        await prisma.publicationForm.update({
            where: { id: publicationFormId },
            data: {
                status: PublicationFormStatus.Published,
                exportedDocumentId,
            },
        });
    },
    // The original's notice as a published link, which is what an amendment's
    // corrigendum is created against.
    async markProcedurePublicationPublished(procedureId: string) {
        const link = await prisma.procedurePublication.findFirstOrThrow({
            where: { procedureId },
            select: { id: true, publicationFormId: true },
        });

        const form = await prisma.publicationForm.update({
            where: { id: link.publicationFormId },
            data: { status: PublicationFormStatus.Published },
            select: { answers: true, providerVersion: true },
        });
        await prisma.publicationFormSubmission.create({
            data: {
                id: createUuid(),
                publicationFormId: link.publicationFormId,
                attempt: 1,
                status: PublicationFormSubmissionStatus.Published,
                providerVersion: form.providerVersion,
                submittedAnswers: form.answers as Prisma.InputJsonValue,
                publishedAt: new Date(),
            } satisfies OmitAuditFields<Prisma.PublicationFormSubmissionUncheckedCreateInput> as Prisma.PublicationFormSubmissionUncheckedCreateInput,
        });
        await prisma.procedurePublication.update({
            where: { id: link.id },
            data: {
                status: PublicationFormStatus.Published,
                publishedAt: new Date(),
                noticeIdentifier: crypto.randomUUID(),
            },
        });
    },
    findCorrigendumByProcedureId(procedureId: string) {
        return prisma.procedurePublication.findFirst({
            where: { procedureId, kind: "CORRIGENDUM" },
        });
    },
    // No Server Action can reach the Signed status yet (the signed-document
    // upload feature is pending), so publish-flow specs set it directly.
    async markSigned(procedureId: string) {
        await prisma.amendmentDecision.updateMany({
            where: { procedureId },
            data: { status: AmendmentDecisionStatus.Signed },
        });
    },
    // Moves the optimistic-concurrency token forward without touching any
    // business field, standing in for a concurrent writer between the read and
    // the write of the signing flow.
    async advanceConcurrencyToken(id: string) {
        await prisma.amendmentDecision.update({
            where: { id },
            data: { updatedAt: new Date() },
        });
    },
};
