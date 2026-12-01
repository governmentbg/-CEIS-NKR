import { createUuid } from "@/building-blocks/domain/ids";
import {
    type OmitAuditFields,
    prisma,
} from "@/building-blocks/infrastructure/database";
import { bulgarianNoticePublicationNumberSequenceName } from "@/building-blocks/infrastructure/publication-numbering";
import {
    type PublicationFormAnswers,
    PublicationFormKind,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import type { PublicationFormAnswerKey } from "@/building-blocks/publication-forms-shared/domain";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";

// Direct database reads for procedure-publication integration assertions, plus a
// narrow write fixture. Like the shared test-repository, these run outside any
// unit-of-work and use `prisma` directly (not getDatabaseClient()), reading the
// committed state a Server Action left.

export const procedurePublicationTestingRepository = {
    findLinkById(procedurePublicationId: string) {
        return prisma.procedurePublication.findUnique({
            where: { id: procedurePublicationId },
            select: {
                id: true,
                procedureId: true,
                publicationFormId: true,
                formKey: true,
                kind: true,
                status: true,
                correctsPublicationId: true,
                noticeIdentifier: true,
                publicationNumber: true,
                publishedAt: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDate: true,
                amendmentDecisionId: true,
                corrigendumNoticeDocumentId: true,
                stateGazetteIssueDeferredAt: true,
            },
        });
    },
    findFormById(publicationFormId: string) {
        return prisma.publicationForm.findUnique({
            where: { id: publicationFormId },
            select: {
                id: true,
                formKey: true,
                kind: true,
                providerVersion: true,
                status: true,
            },
        });
    },
    async findFormAnswers(
        publicationFormId: string,
    ): Promise<PublicationFormAnswers | null> {
        const row = await prisma.publicationForm.findUnique({
            where: { id: publicationFormId },
            select: { answers: true },
        });

        return (row?.answers as unknown as PublicationFormAnswers) ?? null;
    },

    async setFormAnswer(
        publicationFormId: string,
        key: PublicationFormAnswerKey,
        value: string,
    ): Promise<void> {
        const answers = await this.findFormAnswers(publicationFormId);

        if (!answers) {
            throw new Error("Expected the publication form's answers.");
        }

        await prisma.publicationForm.update({
            where: { id: publicationFormId },
            data: {
                answers: {
                    ...answers,
                    values: { ...answers.values, [key]: value },
                } as unknown as Prisma.InputJsonValue,
            },
        });
    },

    // The registry-wide counter every Bulgarian notice's minted publication
    // number draws from, shared with the concession module, for specs asserting
    // that a publication did or did not spend a value.
    async findBulgarianNoticePublicationNumberSequenceValue(): Promise<
        number | null
    > {
        const sequence = await prisma.publicationNumberSequence.findUnique({
            where: { name: bulgarianNoticePublicationNumberSequenceName },
        });

        return sequence?.value ?? null;
    },

    // Strips the identity stamp off a published publication's link row. Notices
    // published before the link row was stamped are in exactly this state, which
    // is why the corrigendum path falls back to reading the identity off the
    // published submission; `alsoClearSubmission` goes further and removes that
    // fallback too — the state Bulgarian notices published before the provider
    // minted an identifier were in, which the 20260819131337 backfill repaired.
    // No code path produces either any more, so specs covering them fabricate
    // them here.
    async clearPublishedNoticeIdentity(
        procedurePublicationId: string,
        { alsoClearSubmission = false }: { alsoClearSubmission?: boolean } = {},
    ): Promise<void> {
        const link = await prisma.procedurePublication.update({
            where: { id: procedurePublicationId },
            data: { noticeIdentifier: null, publicationNumber: null },
            select: { publicationFormId: true },
        });

        if (!alsoClearSubmission) {
            return;
        }

        await prisma.publicationFormSubmission.updateMany({
            where: { publicationFormId: link.publicationFormId },
            data: { externalId: null, externalPublicationNumber: null },
        });
    },

    // Re-keys a link row onto another notice family. No Server Action can produce
    // a procedure publication of a family that has no correction path — the
    // award notices belong to the concession side — so a test that needs one
    // fabricates it here.
    async setLinkFormKey(
        procedurePublicationId: string,
        formKey: string,
    ): Promise<void> {
        await prisma.procedurePublication.update({
            where: { id: procedurePublicationId },
            data: { formKey },
        });
    },

    // Turns a procedure published in the registry into the state the legacy
    // migration leaves one in: the procedure and its notice marked migrated, the
    // notice without a submission and the procedure without an opening decision.
    // Only the migration script writes that state, so specs fabricate it here.
    async stampMigratedNotice({
        procedureId,
        publicationFormId,
    }: {
        readonly procedureId: string;
        readonly publicationFormId: string;
    }): Promise<void> {
        await prisma.$transaction([
            prisma.publicationFormSubmission.deleteMany({
                where: { publicationFormId },
            }),
            prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { isMigrated: true },
            }),
            prisma.openingDecisionDocument.deleteMany({
                where: { openingDecision: { procedureId } },
            }),
            prisma.openingDecision.deleteMany({ where: { procedureId } }),
            prisma.procedure.update({
                where: { id: procedureId },
                data: { isMigrated: true },
            }),
        ]);
    },

    // Seeds a published TED publication of a procedure (its publication form plus
    // the owning link), stamped with the number and date TED published it under.
    // Reaching one through the Server Actions takes the whole TED round trip, so
    // the specs that only read a procedure's publication history set it up here.
    async insertPublishedTedPublication(input: {
        readonly procedureId: string;
        readonly kind: ProcedurePublicationKind;
        readonly formKey: string;
        readonly correctsPublicationId?: string | null;
        readonly publicationNumber: string;
        readonly publishedAt: Date;
    }): Promise<{ id: string }> {
        const publicationFormId = createUuid();
        await prisma.publicationForm.create({
            data: {
                id: publicationFormId,
                formKey: input.formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion: "1.14.0",
                status: PublicationFormStatus.Published,
                answers: {
                    formKey: input.formKey,
                    providerVersion: "1.14.0",
                    values: {},
                    repeatableInstances: {},
                } as unknown as Prisma.InputJsonValue,
            } satisfies OmitAuditFields<Prisma.PublicationFormUncheckedCreateInput> as Prisma.PublicationFormUncheckedCreateInput,
        });

        const id = createUuid();
        await prisma.procedurePublication.create({
            data: {
                id,
                procedureId: input.procedureId,
                publicationFormId,
                formKey: input.formKey,
                kind: input.kind,
                status: ProcedurePublicationStatus.Published,
                correctsPublicationId: input.correctsPublicationId ?? null,
                noticeIdentifier: createUuid(),
                publicationNumber: input.publicationNumber,
                publishedAt: input.publishedAt,
            } satisfies OmitAuditFields<Prisma.ProcedurePublicationUncheckedCreateInput> as Prisma.ProcedurePublicationUncheckedCreateInput,
        });

        return { id };
    },

    // Seeds a published corrigendum (its publication form plus the owning link)
    // already owned by a procedure — the state the deferred apply-back increment
    // produces (a corrigendum moved onto the original after publication). It is
    // not reachable through Server Actions in this increment, so tests that
    // exercise corrigendum chaining set it up here.
    async insertPublishedCorrigendum(input: {
        readonly procedureId: string;
        readonly correctsPublicationId: string;
        readonly noticeIdentifier: string;
        readonly answers: PublicationFormAnswers;
        readonly publicationNumber?: string | null;
        readonly publishedAt?: Date;
        readonly isMigrated?: boolean;
    }): Promise<{ id: string; publicationFormId: string }> {
        const publicationFormId = createUuid();
        await prisma.publicationForm.create({
            data: {
                id: publicationFormId,
                formKey: input.answers.formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion: input.answers.providerVersion,
                status: PublicationFormStatus.Published,
                answers: input.answers as unknown as Prisma.InputJsonValue,
                isMigrated: input.isMigrated ?? false,
            } satisfies OmitAuditFields<Prisma.PublicationFormUncheckedCreateInput> as Prisma.PublicationFormUncheckedCreateInput,
        });

        const id = createUuid();
        await prisma.procedurePublication.create({
            data: {
                id,
                procedureId: input.procedureId,
                publicationFormId,
                formKey: input.answers.formKey,
                kind: ProcedurePublicationKind.Corrigendum,
                status: ProcedurePublicationStatus.Published,
                correctsPublicationId: input.correctsPublicationId,
                noticeIdentifier: input.noticeIdentifier,
                publicationNumber: input.publicationNumber ?? null,
                publishedAt: input.publishedAt ?? new Date(),
            } satisfies OmitAuditFields<Prisma.ProcedurePublicationUncheckedCreateInput> as Prisma.ProcedurePublicationUncheckedCreateInput,
        });

        return { id, publicationFormId };
    },
};
