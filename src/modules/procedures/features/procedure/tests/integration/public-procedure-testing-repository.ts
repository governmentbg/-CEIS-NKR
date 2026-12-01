import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    PublicationFormKind,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import type { AmendmentDecisionStatus } from "../../../amendment-decision/domain/amendment-decision-status";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import type { ConcessionaireSelectionDecisionStatus } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-status";
import type { OpeningDecisionStatus } from "../../../opening-decision/domain/opening-decision-status";
import { ProcedurePublicationKind } from "../../../procedure-publication/domain/procedure-publication-kind";
import { TerminationDecisionStatus } from "../../../termination-decision/domain/termination-decision-status";
import type { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureType } from "../../domain/procedure-type";

// Direct database writes for the public-register specs, which need states the
// Server Actions only reach through long multi-step flows (a corrigendum, a
// signed termination, a completed basic-data form). Those flows have their own
// specs; here they would only slow the read assertions down.

async function findProcedureOrThrow(procedureId: string) {
    const procedure = await prisma.procedure.findUnique({
        where: { id: procedureId },
    });
    if (!procedure) {
        throw new Error(`Expected procedure ${procedureId} to exist.`);
    }

    return procedure;
}

export const publicProcedureTestingRepository = {
    async setSubjectAndType(
        procedureId: string,
        data: {
            readonly procedureType: ProcedureType;
            readonly concessionSubjectType: ConcessionSubjectType;
        },
    ) {
        await prisma.procedure.update({ where: { id: procedureId }, data });
    },

    // The basic-data Server Action only accepts a draft procedure, so specs that
    // read these fields off a published one set them directly.
    async setPublishedBasicData(
        procedureId: string,
        data: {
            readonly estimatedValueEur?: number;
            readonly maxDurationMonths?: number;
            readonly subjectShortDescription?: string;
            readonly submissionDeadline?: Date;
        },
    ) {
        await prisma.procedure.update({ where: { id: procedureId }, data });
    },

    // A second published publication on the same procedure. The register is
    // rooted at the concession notice, so a corrigendum must not produce a
    // second row for the procedure.
    async createPublishedCorrigendum(
        procedureId: string,
        publishedAt: Date,
    ): Promise<{ procedurePublicationId: string }> {
        const notice = await prisma.procedurePublication.findFirst({
            where: {
                procedureId,
                kind: ProcedurePublicationKind.ConcessionNotice,
            },
        });
        if (!notice) {
            throw new Error(
                `Expected procedure ${procedureId} to have a concession notice.`,
            );
        }

        const form = await prisma.publicationForm.findUniqueOrThrow({
            where: { id: notice.publicationFormId },
        });
        const corrigendumFormId = createUuid();

        await prisma.publicationForm.create({
            data: {
                id: corrigendumFormId,
                formKey: form.formKey,
                kind: form.kind,
                providerVersion: form.providerVersion,
                status: PublicationFormStatus.Published,
                answers: form.answers ?? {},
                createdByUserId: form.createdByUserId,
                updatedByUserId: form.updatedByUserId,
            },
        });
        const procedurePublicationId = createUuid();
        await prisma.procedurePublication.create({
            data: {
                id: procedurePublicationId,
                procedureId,
                publicationFormId: corrigendumFormId,
                formKey: notice.formKey,
                kind: ProcedurePublicationKind.Corrigendum,
                status: PublicationFormStatus.Published,
                correctsPublicationId: notice.id,
                publishedAt,
                createdByUserId: notice.createdByUserId,
                updatedByUserId: notice.updatedByUserId,
            },
        });

        return { procedurePublicationId };
    },

    // Attaches the stored notice document to a procedure's publication. In
    // production this is rendered by a background worker after the notice
    // publishes; specs that only read the document back stamp it directly.
    async attachPublicationNoticeDocument(
        procedurePublicationId: string,
        documentId: string,
    ): Promise<void> {
        const publication = await prisma.procedurePublication.findUniqueOrThrow(
            {
                where: { id: procedurePublicationId },
                select: { publicationFormId: true },
            },
        );

        await prisma.publicationForm.update({
            where: { id: publication.publicationFormId },
            data: { exportedDocumentId: documentId },
        });
    },

    async attachCorrigendumNoticeDocument(
        procedurePublicationId: string,
        documentId: string,
    ): Promise<void> {
        await prisma.procedurePublication.update({
            where: { id: procedurePublicationId },
            data: { corrigendumNoticeDocumentId: documentId },
        });
    },

    // A published concession notice on a procedure the create action refuses to
    // publish (an amendment working copy), so a spec can cover what a read does
    // with a notice that must stay private.
    async createPublishedNoticeForProcedure(
        procedureId: string,
        publishedAt: Date,
    ): Promise<{ readonly procedurePublicationId: string }> {
        const procedure = await findProcedureOrThrow(procedureId);
        const publicationFormId = createUuid();
        const procedurePublicationId = createUuid();
        const formKey = "bg:bgp001";

        await prisma.publicationForm.create({
            data: {
                id: publicationFormId,
                formKey,
                kind: PublicationFormKind.BgNational,
                providerVersion: "1",
                status: PublicationFormStatus.Published,
                answers: {},
                createdByUserId: procedure.createdByUserId,
                updatedByUserId: procedure.updatedByUserId,
            },
        });
        await prisma.procedurePublication.create({
            data: {
                id: procedurePublicationId,
                procedureId,
                publicationFormId,
                formKey,
                kind: ProcedurePublicationKind.ConcessionNotice,
                status: PublicationFormStatus.Published,
                publishedAt,
                createdByUserId: procedure.createdByUserId,
                updatedByUserId: procedure.updatedByUserId,
            },
        });

        return { procedurePublicationId };
    },

    async findConcessionNoticeId(
        procedureId: string,
    ): Promise<{ readonly procedurePublicationId: string }> {
        const notice = await prisma.procedurePublication.findFirstOrThrow({
            where: {
                procedureId,
                kind: ProcedurePublicationKind.ConcessionNotice,
            },
            select: { id: true },
        });

        return { procedurePublicationId: notice.id };
    },

    async createSignedTerminationDecision(
        procedureId: string,
        decisionDate: Date,
        signedDocumentId?: string,
        terminationDecisionType?: TerminationDecisionType,
    ): Promise<{ readonly decisionId: string }> {
        const procedure = await findProcedureOrThrow(procedureId);
        const decisionId = createUuid();

        await prisma.terminationDecision.create({
            data: {
                id: decisionId,
                procedureId,
                isForProcedureAboveEuropeanThreshold:
                    procedure.isAboveEuropeanThreshold,
                isForOpenProcedure: true,
                status: TerminationDecisionStatus.Signed,
                decisionDate,
                signedTerminationDecisionDocumentId: signedDocumentId ?? null,
                terminationDecisionType: terminationDecisionType ?? null,
                createdByUserId: procedure.createdByUserId,
                updatedByUserId: procedure.updatedByUserId,
            },
        });
        await prisma.procedure.update({
            where: { id: procedureId },
            data: {
                status: ProcedureStatus.Terminated,
                finishedAt: decisionDate,
                suspendedAt: null,
                resumptionAt: null,
            },
        });

        return { decisionId };
    },

    // Creating a procedure already opens its decision, and there may be only one
    // per procedure, so this drives that decision to a signed outcome instead of
    // inserting a second. Reaching it through the Server Actions needs approval
    // and a signed upload, which the opening-decision specs cover.
    async setOpeningDecisionOutcome(
        procedureId: string,
        data: {
            readonly status: OpeningDecisionStatus;
            readonly signedDocumentId?: string | null;
            readonly decisionNumber?: string;
            readonly decisionDate?: Date;
        },
    ): Promise<{ readonly decisionId: string }> {
        const decision = await prisma.openingDecision.update({
            where: { procedureId },
            data: {
                status: data.status,
                signedOpeningDecisionDocumentId: data.signedDocumentId ?? null,
                decisionNumber: data.decisionNumber ?? null,
                decisionDate: data.decisionDate ?? null,
            },
            select: { id: true },
        });

        return { decisionId: decision.id };
    },

    async createAmendmentDecision(
        procedureId: string,
        data: {
            readonly status: AmendmentDecisionStatus;
            readonly signedDocumentId?: string | null;
            readonly decisionNumber?: string;
            readonly decisionDate?: Date;
        },
    ): Promise<{ readonly decisionId: string }> {
        const procedure = await findProcedureOrThrow(procedureId);
        const decisionId = createUuid();

        await prisma.amendmentDecision.create({
            data: {
                id: decisionId,
                procedureId,
                status: data.status,
                signedAmendmentDecisionDocumentId:
                    data.signedDocumentId ?? null,
                decisionNumber: data.decisionNumber ?? null,
                decisionDate: data.decisionDate ?? null,
                createdByUserId: procedure.createdByUserId,
                updatedByUserId: procedure.updatedByUserId,
            },
        });

        return { decisionId };
    },

    async createConcessionaireSelectionDecision(
        procedureId: string,
        data: {
            readonly status: ConcessionaireSelectionDecisionStatus;
            readonly kind?: ConcessionaireSelectionDecisionKind;
            readonly signedDocumentId?: string | null;
            readonly decisionNumber?: string;
            readonly decisionDate?: Date;
        },
    ): Promise<{ readonly decisionId: string }> {
        const procedure = await findProcedureOrThrow(procedureId);
        const decisionId = createUuid();

        await prisma.concessionaireSelectionDecision.create({
            data: {
                id: decisionId,
                procedureId,
                kind:
                    data.kind ??
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                status: data.status,
                signedDocumentId: data.signedDocumentId ?? null,
                decisionNumber: data.decisionNumber ?? null,
                decisionDate: data.decisionDate ?? null,
                createdByUserId: procedure.createdByUserId,
                updatedByUserId: procedure.updatedByUserId,
            },
        });

        return { decisionId };
    },
};
