import { beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    getConcedentProcedureManagers,
    getSystemGlobalAdministratorEmails,
} from "@/modules/core";
import {
    findProcedureBatchesDueForClosingReminder,
    recordProcedureBatchClosingRemindersSent,
} from "@/modules/procedures";
import { enqueueProcedureBatchClosingReminderEmails } from "../../procedure-batch-closing-reminder-email-job";
import { runProcedureBatchClosingReminder } from "../../run-procedure-batch-closing-reminder";

const mocks = vi.hoisted(() => ({
    executeInTransaction: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: mocks.executeInTransaction,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: {
        error: vi.fn(),
        warn: vi.fn(),
    },
}));

vi.mock("@/modules/core", () => ({
    getConcedentProcedureManagers: vi.fn(),
    getSystemGlobalAdministratorEmails: vi.fn(),
}));

vi.mock("@/modules/procedures", () => ({
    findProcedureBatchesDueForClosingReminder: vi.fn(),
    recordProcedureBatchClosingRemindersSent: vi.fn(),
}));

vi.mock("../../procedure-batch-closing-reminder-email-job", () => ({
    enqueueProcedureBatchClosingReminderEmails: vi.fn(),
}));

const now = new Date("2026-10-12T00:00:00.000Z");
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const officerEmail = "officer@sofia.example.test";
const systemAdministratorEmail = "registry-admin@example.test";

function batch(id: string) {
    return {
        id,
        concedentOrganizationId,
        procedureId: `procedure-${id}`,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.executeInTransaction.mockImplementation(
        async (run: () => Promise<unknown>) => run(),
    );
    vi.mocked(getSystemGlobalAdministratorEmails).mockResolvedValue([
        systemAdministratorEmail,
    ]);
    vi.mocked(getConcedentProcedureManagers).mockResolvedValue([
        {
            organizationId: concedentOrganizationId,
            organizationName: "Sofia Municipality",
            emails: [officerEmail],
        },
    ]);
});

describe("runProcedureBatchClosingReminder", () => {
    describe("success", () => {
        it("stamps the due batches of each concedent and queues one e-mail for it", async () => {
            // Arrange
            const dueBatches = [batch("1"), batch("2")];
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue(dueBatches as never);
            vi.mocked(
                recordProcedureBatchClosingRemindersSent,
            ).mockResolvedValue(["1", "2"]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(
                findProcedureBatchesDueForClosingReminder,
            ).toHaveBeenCalledWith(now);
            expect(getConcedentProcedureManagers).toHaveBeenCalledWith([
                concedentOrganizationId,
            ]);
            expect(
                recordProcedureBatchClosingRemindersSent,
            ).toHaveBeenCalledWith(["1", "2"], now);
            expect(
                enqueueProcedureBatchClosingReminderEmails,
            ).toHaveBeenCalledWith([
                {
                    concedentOrganizationId,
                    concedentName: "Sofia Municipality",
                    to: [officerEmail],
                    bcc: [systemAdministratorEmail],
                    batches: dueBatches,
                },
            ]);
            expect(summary).toEqual({
                remindedBatches: 2,
                queuedEmails: 1,
                unreachableConcedents: 0,
                failedConcedents: 0,
            });
        });

        it("queues one e-mail per recipient chunk when a concedent has more procedure managers than one e-mail may address", async () => {
            // Arrange
            const dueBatches = [batch("1")];
            const officerEmails = Array.from(
                { length: 50 },
                (_, index) => `officer-${index}@sofia.example.test`,
            );
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue(dueBatches as never);
            vi.mocked(getConcedentProcedureManagers).mockResolvedValue([
                {
                    organizationId: concedentOrganizationId,
                    organizationName: "Sofia Municipality",
                    emails: officerEmails,
                },
            ]);
            vi.mocked(
                recordProcedureBatchClosingRemindersSent,
            ).mockResolvedValue(["1"]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(
                enqueueProcedureBatchClosingReminderEmails,
            ).toHaveBeenCalledWith([
                {
                    concedentOrganizationId,
                    concedentName: "Sofia Municipality",
                    to: officerEmails,
                    bcc: [],
                    batches: dueBatches,
                },
                {
                    concedentOrganizationId,
                    concedentName: "Sofia Municipality",
                    to: [systemAdministratorEmail],
                    bcc: [],
                    batches: dueBatches,
                },
            ]);
            expect(summary).toEqual({
                remindedBatches: 1,
                queuedEmails: 2,
                unreachableConcedents: 0,
                failedConcedents: 0,
            });
        });

        it("queues no e-mail when another run has already stamped every due batch", async () => {
            // Arrange
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue([batch("1")] as never);
            vi.mocked(
                recordProcedureBatchClosingRemindersSent,
            ).mockResolvedValue([]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(
                enqueueProcedureBatchClosingReminderEmails,
            ).not.toHaveBeenCalled();
            expect(summary).toEqual({
                remindedBatches: 0,
                queuedEmails: 0,
                unreachableConcedents: 0,
                failedConcedents: 0,
            });
        });

        it("returns an empty summary without contacting the concedents when no batch is due", async () => {
            // Arrange
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue([]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(getConcedentProcedureManagers).not.toHaveBeenCalled();
            expect(
                recordProcedureBatchClosingRemindersSent,
            ).not.toHaveBeenCalled();
            expect(summary).toEqual({
                remindedBatches: 0,
                queuedEmails: 0,
                unreachableConcedents: 0,
                failedConcedents: 0,
            });
        });

        it("counts a concedent without any address as unreachable and logs it", async () => {
            // Arrange
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue([batch("1")] as never);
            vi.mocked(getSystemGlobalAdministratorEmails).mockResolvedValue([]);
            vi.mocked(getConcedentProcedureManagers).mockResolvedValue([
                {
                    organizationId: concedentOrganizationId,
                    organizationName: "Sofia Municipality",
                    emails: [],
                },
            ]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(summary.unreachableConcedents).toBe(1);
            expect(
                recordProcedureBatchClosingRemindersSent,
            ).not.toHaveBeenCalled();
            expect(logger.warn).toHaveBeenCalledWith(
                "procedures.batch-closing-reminder.no-recipient",
                { concedentOrganizationId },
            );
        });

        it("counts a concedent whose reminder fails and still processes the rest", async () => {
            // Arrange
            const failure = new Error("Database unavailable");
            const otherConcedentId = "22222222-2222-7222-8222-222222222222";
            vi.mocked(
                findProcedureBatchesDueForClosingReminder,
            ).mockResolvedValue([
                batch("1"),
                { ...batch("2"), concedentOrganizationId: otherConcedentId },
            ] as never);
            vi.mocked(getConcedentProcedureManagers).mockResolvedValue([
                {
                    organizationId: concedentOrganizationId,
                    organizationName: "Sofia Municipality",
                    emails: [officerEmail],
                },
                {
                    organizationId: otherConcedentId,
                    organizationName: "Plovdiv Municipality",
                    emails: ["officer@plovdiv.example.test"],
                },
            ]);
            vi.mocked(recordProcedureBatchClosingRemindersSent)
                .mockRejectedValueOnce(failure)
                .mockResolvedValueOnce(["2"]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(summary).toEqual({
                remindedBatches: 1,
                queuedEmails: 1,
                unreachableConcedents: 0,
                failedConcedents: 1,
            });
            expect(logger.error).toHaveBeenCalledWith(
                failure,
                "procedures.batch-closing-reminder.concedent-failed",
                { concedentOrganizationId },
            );
        });
    });
});
