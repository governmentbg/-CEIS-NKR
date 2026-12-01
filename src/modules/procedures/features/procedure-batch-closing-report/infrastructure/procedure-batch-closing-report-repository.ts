import "server-only";

import {
    formatIsoCalendarDate,
    parseIsoCalendarDate,
} from "@/building-blocks/domain/calendar-date";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import type { ClosingReportAppeal } from "../domain/closing-report-appeal";
import type { ProcedureBatchClosingReportStatus } from "../domain/closing-report-options";
import {
    type ClosingReportRankedParticipant,
    ProcedureBatchClosingReport,
} from "../domain/procedure-batch-closing-report";

type ProcedureBatchClosingReportRow =
    Prisma.ProcedureBatchClosingReportGetPayload<NonNullable<unknown>>;

type StoredAppeal = Omit<ClosingReportAppeal, "cpcActDate" | "sacActDate"> & {
    readonly cpcActDate: string | null;
    readonly sacActDate: string | null;
};

type WriteData = OmitAuditFields<
    Omit<
        Prisma.ProcedureBatchClosingReportUncheckedCreateInput,
        "id" | "batchId"
    >
>;

// The appeal dates are calendar days, kept in the JSON column as `YYYY-MM-DD`
// so they read back as the same day whatever the server's zone.
function toStoredAppeal(
    appeal: ClosingReportAppeal | null,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    if (appeal === null) {
        return Prisma.DbNull;
    }

    const stored: StoredAppeal = {
        ...appeal,
        cpcActDate:
            appeal.cpcActDate === null
                ? null
                : formatIsoCalendarDate(appeal.cpcActDate),
        sacActDate:
            appeal.sacActDate === null
                ? null
                : formatIsoCalendarDate(appeal.sacActDate),
    };

    return stored as unknown as Prisma.InputJsonValue;
}

function fromStoredAppeal(
    value: Prisma.JsonValue | null,
): ClosingReportAppeal | null {
    if (value === null) {
        return null;
    }

    const stored = value as unknown as StoredAppeal;

    return {
        ...stored,
        cpcActDate:
            stored.cpcActDate === null
                ? null
                : parseIsoCalendarDate(stored.cpcActDate),
        sacActDate:
            stored.sacActDate === null
                ? null
                : parseIsoCalendarDate(stored.sacActDate),
    };
}

function toDomain(
    row: ProcedureBatchClosingReportRow,
): ProcedureBatchClosingReport {
    return new ProcedureBatchClosingReport({
        ...row,
        status: row.status as ProcedureBatchClosingReportStatus,
        rankedParticipants:
            (row.rankedParticipants as unknown as
                | ClosingReportRankedParticipant[]
                | null) ?? [],
        openingDecisionAppeal: fromStoredAppeal(row.openingDecisionAppeal),
        awardDecisionAppeal: fromStoredAppeal(row.awardDecisionAppeal),
        otherActionAppeal: fromStoredAppeal(row.otherActionAppeal),
        commissionDecisionAppeal: fromStoredAppeal(
            row.commissionDecisionAppeal,
        ),
    });
}

function toWriteData(report: ProcedureBatchClosingReport): WriteData {
    const { answers } = report;

    return {
        status: report.status,
        applicationsAndOffersDeadline: answers.applicationsAndOffersDeadline,
        applicationsDeadline: answers.applicationsDeadline,
        preliminaryOffersDeadline: answers.preliminaryOffersDeadline,
        applicationsAndPreliminaryOffersDeadline:
            answers.applicationsAndPreliminaryOffersDeadline,
        finalOffersDeadline: answers.finalOffersDeadline,
        otherProcedureDeadlines: answers.otherProcedureDeadlines,
        concessionPaymentCriterion: answers.concessionPaymentCriterion,
        concessionDurationCriterion: answers.concessionDurationCriterion,
        otherAwardCriteria: [...answers.otherAwardCriteria],
        applicationsAndOffersCount: answers.applicationsAndOffersCount,
        smeParticipantsCount: answers.smeParticipantsCount,
        excludedArt99Count: answers.excludedArt99Count,
        notEvaluatedArt102Count: answers.notEvaluatedArt102Count,
        applicantsCount: answers.applicantsCount,
        excludedArt106Count: answers.excludedArt106Count,
        preliminaryOffersCount: answers.preliminaryOffersCount,
        excludedArt109Count: answers.excludedArt109Count,
        applicationsAndPreliminaryOffersCount:
            answers.applicationsAndPreliminaryOffersCount,
        excludedArt112Count: answers.excludedArt112Count,
        finalOffersCount: answers.finalOffersCount,
        excludedParticipantsCount: answers.excludedParticipantsCount,
        rankedParticipants:
            answers.rankedParticipants as unknown as Prisma.InputJsonValue,
        hasAppeals: answers.hasAppeals,
        openingDecisionAppeal: toStoredAppeal(answers.openingDecisionAppeal),
        awardDecisionAppeal: toStoredAppeal(answers.awardDecisionAppeal),
        otherActionAppeal: toStoredAppeal(answers.otherActionAppeal),
        commissionDecisionAppeal: toStoredAppeal(
            answers.commissionDecisionAppeal,
        ),
        awardDecisionPreliminaryExecution:
            answers.awardDecisionPreliminaryExecution,
        wasSuspended: answers.wasSuspended,
        suspensionGrounds: [...answers.suspensionGrounds],
        terminationDecisionPreliminaryExecution:
            answers.terminationDecisionPreliminaryExecution,
        concessionaireName: answers.concessionaireName,
        concessionaireEik: answers.concessionaireEik,
        concessionaireOtherRegistration:
            answers.concessionaireOtherRegistration,
        concessionaireNationality: answers.concessionaireNationality,
        concessionaireParticipationForm:
            answers.concessionaireParticipationForm,
        concessionaireIsSme: answers.concessionaireIsSme,
        concessionDurationMonths: answers.concessionDurationMonths,
        hasTermExtensions: answers.hasTermExtensions,
        termExtensionMonths: answers.termExtensionMonths,
        additionalInformation: answers.additionalInformation,
    };
}

async function findByBatchId(
    batchId: string,
): Promise<ProcedureBatchClosingReport | null> {
    const row =
        await getDatabaseClient().procedureBatchClosingReport.findUnique({
            where: { batchId },
        });

    return row ? toDomain(row) : null;
}

export const procedureBatchClosingReportRepository = {
    findByBatchId,

    // Locks the report row so a save cannot land between the moment closing
    // validates the report and the moment it submits it. Only meaningful inside
    // a transaction.
    async findByBatchIdForUpdate(
        batchId: string,
    ): Promise<ProcedureBatchClosingReport | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure_batch_closing_report"
            WHERE "batchId" = ${batchId}::uuid FOR UPDATE
        `;

        return rows.length > 0 ? findByBatchId(batchId) : null;
    },

    async create(report: ProcedureBatchClosingReport): Promise<void> {
        await getDatabaseClient().procedureBatchClosingReport.create({
            data: {
                id: report.id,
                batchId: report.batchId,
                ...toWriteData(report),
            } as Prisma.ProcedureBatchClosingReportUncheckedCreateInput,
        });
    },

    async update(report: ProcedureBatchClosingReport): Promise<void> {
        await getDatabaseClient().procedureBatchClosingReport.update({
            data: toWriteData(report),
            where: { id: report.id },
        });
    },
};
