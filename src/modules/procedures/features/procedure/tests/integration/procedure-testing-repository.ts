import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";

import type { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";

// Direct database reads for procedure integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma` directly
// (not getDatabaseClient()), reading the committed state a Server Action left.

// The lifecycle dates a status implies, so a helper that sets the status
// directly cannot leave a row the CHECK constraints reject or the public
// register would read wrongly: finishedAt and suspendedAt are tied to their
// status in both directions, and the endings clear the resumption the way the
// domain does. An open status leaves resumptionAt alone — a resumed procedure
// legitimately keeps one. The domain stamps the real moment; a fixture only has
// to be consistent.
function toLifecycleDatesFor(status: ProcedureStatus) {
    const hasEnded =
        status === ProcedureStatus.Completed ||
        status === ProcedureStatus.Terminated;
    const isSuspended = status === ProcedureStatus.Suspended;

    return {
        finishedAt: hasEnded ? new Date() : null,
        suspendedAt: isSuspended ? new Date() : null,
        ...(hasEnded || isSuspended ? { resumptionAt: null } : {}),
    };
}

// Every fixture registry file gets its own number so assertions on one spec's
// number cannot match another's. Mirrors the official Lot ID shape
// `1[G][S][P]-[sequence]/DD.MM.YYYY` (ДТС §9.2.2.4) with a unique sequence.
function uniquePublicationNumber(): string {
    const sequence = globalThis.crypto
        .randomUUID()
        .replace(/\D/g, "")
        .slice(0, 9)
        .padEnd(9, "0");

    return `1127-${sequence}/11.07.2025`;
}

async function createOpenBatch(
    procedure: {
        readonly concedentOrganizationId: string;
        readonly createdByUserId: string;
    },
    publicationNumber?: string,
): Promise<string> {
    const batch = await prisma.procedureBatch.create({
        data: {
            id: createUuid(),
            publicationNumber: publicationNumber ?? uniquePublicationNumber(),
            concedentOrganizationId: procedure.concedentOrganizationId,
            status: ProcedureBatchStatus.Open,
            createdByUserId: procedure.createdByUserId,
            updatedByUserId: procedure.createdByUserId,
        },
        select: { id: true },
    });

    return batch.id;
}

export const procedureTestingRepository = {
    // Only the legacy data migration marks a procedure as migrated, writing the
    // row directly, so specs stamp that state here.
    async stampMigrated(procedureId: string) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { isMigrated: true },
        });
    },
    // Only the legacy data migration ends a procedure without the date it
    // ended, writing the row directly, so specs stamp that state here.
    async stampEndedWithoutFinishedAt(
        procedureId: string,
        {
            isMigrated,
            status,
        }: { isMigrated: boolean; status: ProcedureStatus },
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { isMigrated, status, finishedAt: null },
        });
    },
    // Only the legacy data migration suspends a procedure without the date it
    // was suspended, writing the row directly, so specs stamp that state here.
    async stampSuspendedWithoutSuspendedAt(
        procedureId: string,
        { isMigrated }: { isMigrated: boolean },
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: {
                isMigrated,
                status: ProcedureStatus.Suspended,
                suspendedAt: null,
            },
        });
    },
    // Only the legacy data migration closes a registry file without a closing
    // date or document, writing the row directly, so specs stamp it here.
    async stampBatchClosedWithoutClosing(
        batchId: string,
        { isMigrated }: { isMigrated: boolean },
    ) {
        await prisma.procedureBatch.update({
            where: { id: batchId },
            data: {
                isMigrated,
                status: ProcedureBatchStatus.Closed,
                closedOn: null,
                closingDocumentId: null,
            },
        });
    },
    // Only the legacy data migration loads a BGN original, writing the row
    // directly, so specs stamp it here together with the provenance and status
    // the CHECK constraint ties it to.
    async stampEstimatedValueBgn(
        procedureId: string,
        data: {
            readonly isMigrated: boolean;
            readonly status: ProcedureStatus;
            readonly estimatedValueBgn: number;
            readonly amendmentOfProcedureId?: string;
        },
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { ...data, ...toLifecycleDatesFor(data.status) },
        });
    },
    // Only the legacy data migration loads the OJ S number, writing the row
    // directly, so specs stamp it here.
    async stampLegacyOjsNumber(procedureId: string, legacyOjsNumber: string) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { legacyOjsNumber },
        });
    },
    async stampConcessionSubjectType(
        procedureId: string,
        concessionSubjectType: ConcessionSubjectType,
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { concessionSubjectType },
        });
    },
    async stampBasicDataEnriched(procedureId: string) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { basicDataEnrichedAt: new Date() },
        });
    },
    findById(procedureId: string) {
        return prisma.procedure.findUnique({
            where: { id: procedureId },
            include: { batch: true },
        });
    },
    async findJointConcedentOrganizationIds(procedureId: string) {
        const jointConcedents = await prisma.procedureJointConcedent.findMany({
            where: { procedureId },
            select: { organizationId: true },
            orderBy: { position: "asc" },
        });

        return jointConcedents.map(
            (jointConcedent) => jointConcedent.organizationId,
        );
    },
    findBatchById(batchId: string) {
        return prisma.procedureBatch.findUnique({ where: { id: batchId } });
    },
    findBatchByPublicationNumber(publicationNumber: string) {
        return prisma.procedureBatch.findUnique({
            where: { publicationNumber },
        });
    },
    // Moves a procedure's own updatedAt without touching any business field, so
    // a change-detection spec can place it inside or outside a window
    // independently of when the fixture was actually created.
    async setUpdatedAt(procedureId: string, updatedAt: Date) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { updatedAt },
        });
    },
    // A soft-delete's `deletedAt` reaches the database only as "now", through
    // the real Server Action, so specs covering the hard-delete sweep's
    // retention window backdate it directly here.
    async setDeletedAt(procedureId: string, deletedAt: Date) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { deletedAt },
        });
    },
    // Same as setUpdatedAt above, for the registry file's own row and its
    // closing date, which the change detection reads separately.
    async setBatchUpdatedAt(batchId: string, updatedAt: Date) {
        await prisma.procedureBatch.update({
            where: { id: batchId },
            data: { updatedAt },
        });
    },
    // The counter row every procedure Lot ID draws its sequence value from, for
    // specs asserting that an opening did or did not spend one.
    async findProcedureLotSequenceValue(): Promise<number | null> {
        const sequence = await prisma.publicationNumberSequence.findUnique({
            where: { name: "procedure" },
        });

        return sequence?.value ?? null;
    },
    // Reaching a published status through a Server Action requires the full TED
    // publication flow, so specs that only need a published procedure set the
    // status directly. Opening enters the procedure in a registry file, so one
    // is created here too — unless the procedure is a repeat, which already
    // belongs to the file it continues. Specs that assert on the number pass
    // one in.
    async markOpenForSubmission(
        procedureId: string,
        publicationNumber?: string,
    ): Promise<{ readonly batchId: string }> {
        const procedure = await prisma.procedure.findUniqueOrThrow({
            where: { id: procedureId },
            select: {
                batchId: true,
                concedentOrganizationId: true,
                createdByUserId: true,
            },
        });

        const batchId =
            procedure.batchId ??
            (await createOpenBatch(procedure, publicationNumber));

        await prisma.procedure.update({
            where: { id: procedureId },
            data: { status: ProcedureStatus.Open, batchId },
        });

        return { batchId };
    },
    // The legacy data migration enters a migrated draft in an open registry
    // file holding its legacy Lot ID, writing the rows directly, so specs
    // reproduce that state here without changing the procedure's status.
    async linkToNewOpenBatch(
        procedureId: string,
    ): Promise<{ readonly batchId: string }> {
        const procedure = await prisma.procedure.findUniqueOrThrow({
            where: { id: procedureId },
            select: { concedentOrganizationId: true, createdByUserId: true },
        });
        const batchId = await createOpenBatch(procedure);

        await prisma.procedure.update({
            where: { id: procedureId },
            data: { batchId },
        });

        return { batchId };
    },
    async linkToBatch(procedureId: string, batchId: string) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: { batchId },
        });
    },
    // Terminating with a repeat creates the repeat inside its predecessor's
    // registry file, which needs the whole termination decision flow; read
    // specs that only need the link stamp it directly.
    async stampRepeatOf(procedureId: string, repeatOfProcedureId: string) {
        const predecessor = await prisma.procedure.findUniqueOrThrow({
            where: { id: repeatOfProcedureId },
            select: { batchId: true },
        });

        await prisma.procedure.update({
            where: { id: procedureId },
            data: { repeatOfProcedureId, batchId: predecessor.batchId },
        });
    },
    // The document an upload left on an open file before the closing report
    // replaced the upload; no action attaches one any more.
    async setBatchClosingDocument(batchId: string, closingDocumentId: string) {
        await prisma.procedureBatch.update({
            where: { id: batchId },
            data: { closingDocumentId },
        });
    },
    // A closed registry file stamped directly: for a closing date a spec wants
    // to control, and for the state only a hand edit of the data can produce —
    // a closed file next to a procedure that has not ended, which the close
    // action refuses and the opening guard has to meet.
    async markBatchClosed(
        batchId: string,
        closingDocumentId: string,
        closedOn: Date = new Date(),
    ) {
        await prisma.procedureBatch.update({
            where: { id: batchId },
            data: {
                status: ProcedureBatchStatus.Closed,
                closingDocumentId,
                closedOn,
            },
        });
    },
    // A reminder stamped directly, so a spec can place it before or inside the
    // four-week window without waiting for a real earlier run.
    async setBatchClosingReminderSentAt(
        batchId: string,
        closingReminderSentAt: Date,
    ) {
        await prisma.procedureBatch.update({
            where: { id: batchId },
            data: { closingReminderSentAt },
        });
    },
    // A submission deadline reaches the database only through a Server Action
    // that requires it to be in the future, so specs that need a past one set
    // the status and the deadline directly.
    async setStatusAndSubmissionDeadline(
        procedureId: string,
        status: ProcedureStatus,
        submissionDeadline: Date | null,
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: {
                status,
                submissionDeadline,
                ...toLifecycleDatesFor(status),
            },
        });
    },
    // A suspension the way the complaint feature leaves one, for specs that
    // exercise what the procedure feature does with it rather than how it got
    // there. Reaching this state through the Server Actions needs a whole
    // complaint file, which the complaint feature's own specs cover.
    async setSuspension(procedureId: string, suspendedAt: Date = new Date()) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: {
                status: ProcedureStatus.Suspended,
                ...toLifecycleDatesFor(ProcedureStatus.Suspended),
                suspendedAt,
            },
        });
    },
    // Reaching a terminal or suspended status through the Server Actions needs a
    // whole decision flow, so specs about the public register's period filters —
    // which care about the dates rather than how they were reached — set the
    // status and its date together. Together, because the CHECK constraints
    // reject either one without the other.
    async setLifecycleDate(
        procedureId: string,
        status: ProcedureStatus,
        dates: {
            readonly finishedAt?: Date | null;
            readonly suspendedAt?: Date | null;
            readonly resumptionAt?: Date | null;
        },
    ) {
        await prisma.procedure.update({
            where: { id: procedureId },
            data: {
                status,
                ...toLifecycleDatesFor(status),
                ...dates,
            },
        });
    },
    // The audit trail the write extensions leave for a procedure, newest first.
    // Bulk writes bypass those extensions, so specs covering status transitions
    // assert the transition was recorded.
    findAuditEntries(procedureId: string) {
        return prisma.auditEntry.findMany({
            where: { entityName: "Procedure", entityId: procedureId },
            orderBy: { createdAt: "desc" },
        });
    },
    findByConcedentOrganizationId(concedentOrganizationId: string) {
        return prisma.procedure.findMany({
            where: { concedentOrganizationId },
        });
    },
    findAmendmentByOriginalProcedureId(originalProcedureId: string) {
        return prisma.procedure.findUnique({
            where: { amendmentOfProcedureId: originalProcedureId },
        });
    },
    async findLinkedPublicationForm(procedureId: string) {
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
    findProcedurePublication(procedureId: string) {
        return prisma.procedurePublication.findFirst({
            where: { procedureId },
        });
    },
    // Stamps a publication as published on a chosen date. Reaching this state
    // through the Server Actions needs the full TED hand-over, which the
    // publish specs cover; specs that only need published notices to read back
    // set the outcome directly so they can control the dates they assert on.
    async markPublicationPublished(
        procedurePublicationId: string,
        publishedAt: Date,
    ) {
        await prisma.procedurePublication.update({
            where: { id: procedurePublicationId },
            data: { status: PublicationFormStatus.Published, publishedAt },
        });
    },
    // Same as setUpdatedAt above, for a publication row.
    async setPublicationUpdatedAt(
        procedurePublicationId: string,
        updatedAt: Date,
    ) {
        await prisma.procedurePublication.update({
            where: { id: procedurePublicationId },
            data: { updatedAt },
        });
    },
    findLatestSubmission(publicationFormId: string) {
        return prisma.publicationFormSubmission.findFirst({
            where: { publicationFormId },
            orderBy: { attempt: "desc" },
        });
    },
};
