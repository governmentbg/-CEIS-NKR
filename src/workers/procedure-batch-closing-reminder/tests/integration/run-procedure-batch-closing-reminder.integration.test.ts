import { beforeEach, describe, expect, it, vi } from "vitest";

import { employeeStatus } from "@/building-blocks/domain/employee-status";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { getCurrentTransaction } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    enqueueProcedureBatchClosingReminderEmailsMock,
    findProcedureBatchesDueForClosingReminderMock,
    getSystemGlobalAdministratorEmailsMock,
} from "@/tests/integration/module-test-doubles";
import {
    addConcedentEmployee,
    addSystemAdminEmployee,
    blockOrganization,
    buildContactDetailsInput,
    createConcedent,
} from "@/tests/integration/shared-initial-data-factory";
import {
    signInAsSeededSystemAdministrator,
    signInAsUser,
} from "@/tests/integration/test-auth";
import { seededSystemAdministrator } from "@/tests/integration/test-repository";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { updateConcedentAction } from "../../../../modules/core/features/concedent/application/update-concedent/update-concedent.action";
import { ConcedentContactDetailsType } from "../../../../modules/core/features/concedent/domain/concedent-contact-details-type";
import { updateEmployeeStatusAction } from "../../../../modules/core/features/organization/application/update-employee-status/update-employee-status.action";
import { setBanStatusAction } from "../../../../modules/core/features/user/application/set-ban-status/set-ban-status.action";
import { ProcedureStatus } from "../../../../modules/procedures/features/procedure/domain/procedure-status";
import { createEndedProcedureInBatchForOfficer } from "../../../../modules/procedures/features/procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../../modules/procedures/features/procedure/tests/integration/procedure-testing-repository";
import type { ProcedureBatchClosingReminderEmailJob } from "../../procedure-batch-closing-reminder-email-job";
import { runProcedureBatchClosingReminder } from "../../run-procedure-batch-closing-reminder";

const DAY_MS = 24 * 60 * 60 * 1000;

const ownOrganizationIds = new Set<string>();

// The integration database has no pg-boss schema, so the queue is mocked. The
// mock still refuses a call outside a transaction, as the real queue client
// does, so every spec checks the e-mail is queued in the stamp's transaction.
async function enqueueInsideTransaction(): Promise<void> {
    if (!getCurrentTransaction()) {
        throw new Error("Queue jobs must be dispatched inside a transaction.");
    }
}

// Integration files run in parallel against one database, and a run stamps
// every due file it finds. Narrowing the sweep to the concedents this file
// creates keeps it from stamping files another spec is asserting on.
async function findOwnProcedureBatchesDueForClosingReminder(now: Date) {
    const { findProcedureBatchesDueForClosingReminder } = await vi.importActual<
        typeof import("@/modules/procedures")
    >("@/modules/procedures");

    return (await findProcedureBatchesDueForClosingReminder(now)).filter(
        (row) => ownOrganizationIds.has(row.concedentOrganizationId),
    );
}

// The officer, the concedent's own address and its service address get
// different e-mails, so a spec can tell which one the reminder is sent to.
async function createConcedentWithEndedBatch(label: string) {
    const serviceEmail = uniqueEmail(`reminder-service-${label.toLowerCase()}`);
    const officerEmail = uniqueEmail(`reminder-officer-${label.toLowerCase()}`);
    const concedent = await createConcedent({
        organizationName: uniqueName(`Reminder Run ${label} Muni`),
        concedentName: uniqueName(`Reminder Run ${label} Concedent`),
        invitationEmail: officerEmail,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    expectSuccessResult(
        await updateConcedentAction({
            concedentId: concedent.concedentId,
            contactDetails: [
                {
                    ...buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    email: uniqueEmail(
                        `reminder-concedent-${label.toLowerCase()}`,
                    ),
                },
                {
                    ...buildContactDetailsInput(
                        ConcedentContactDetailsType.Service,
                    ),
                    email: serviceEmail,
                },
            ],
        }),
    );
    ownOrganizationIds.add(concedent.organizationId);
    const { batchId } = await createEndedProcedureInBatchForOfficer({
        concessionName: uniqueName(`Reminder Run ${label} Concession`),
        endedStatus: ProcedureStatus.Completed,
    });

    return {
        organizationId: concedent.organizationId,
        officerUserId: concedent.employeeUserId,
        officerEmail: concedent.invitationEmail,
        batchId,
        serviceEmail,
    };
}

function queuedJobsFor(
    organizationId: string,
): ProcedureBatchClosingReminderEmailJob[] {
    return enqueueProcedureBatchClosingReminderEmailsMock.mock.calls
        .flatMap(
            ([jobs]) =>
                jobs as readonly ProcedureBatchClosingReminderEmailJob[],
        )
        .filter((job) => job.concedentOrganizationId === organizationId);
}

describe("runProcedureBatchClosingReminder", { timeout: 180_000 }, () => {
    beforeEach(() => {
        enqueueProcedureBatchClosingReminderEmailsMock.mockImplementation(
            enqueueInsideTransaction,
        );
        findProcedureBatchesDueForClosingReminderMock.mockImplementation(
            findOwnProcedureBatchesDueForClosingReminder,
        );
    });

    describe("success", () => {
        it("queues one e-mail to the concedent's active procedure managers with every global administrator in BCC and stamps the file", async () => {
            // Arrange
            const now = new Date();
            const globalAdministrator = await addSystemAdminEmployee({
                email: uniqueEmail("reminder-global-administrator"),
                roles: [authorizationRoleNames.systemGlobalAdministrator],
            });
            const moderator = await addSystemAdminEmployee({
                email: uniqueEmail("reminder-moderator"),
                roles: [authorizationRoleNames.systemModerator],
            });
            const {
                organizationId,
                officerUserId,
                officerEmail,
                batchId,
                serviceEmail,
            } = await createConcedentWithEndedBatch("Bcc");
            const secondOfficer = await addConcedentEmployee({
                organizationId,
                inviterUserId: officerUserId,
                email: uniqueEmail("reminder-second-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            const administrator = await addConcedentEmployee({
                organizationId,
                inviterUserId: officerUserId,
                email: uniqueEmail("reminder-administrator"),
                roles: [authorizationRoleNames.organizationAdministrator],
            });
            const blockedOfficer = await addConcedentEmployee({
                organizationId,
                inviterUserId: officerUserId,
                email: uniqueEmail("reminder-blocked-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            const bannedOfficer = await addConcedentEmployee({
                organizationId,
                inviterUserId: officerUserId,
                email: uniqueEmail("reminder-banned-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsUser(officerUserId);
            expectSuccessResult(
                await updateEmployeeStatusAction(
                    blockedOfficer.employeeId,
                    employeeStatus.blocked,
                ),
            );
            await signInAsSeededSystemAdministrator();
            expectSuccessResult(
                await setBanStatusAction(bannedOfficer.userId, true),
            );

            // Act
            await runProcedureBatchClosingReminder(now);

            // Assert
            const [job, ...otherJobs] = queuedJobsFor(organizationId);
            expect(otherJobs).toEqual([]);
            expect(new Set(job?.to)).toEqual(
                new Set([officerEmail, secondOfficer.email]),
            );
            expect(job?.to).not.toContain(serviceEmail);
            expect(job?.to).not.toContain(administrator.email);
            expect(job?.to).not.toContain(blockedOfficer.email);
            expect(job?.to).not.toContain(bannedOfficer.email);
            expect(job?.bcc).toContain(seededSystemAdministrator.email);
            expect(job?.bcc).toContain(globalAdministrator.email);
            expect(job?.bcc).not.toContain(moderator.email);
            expect(job?.batches.map((batch) => batch.id)).toEqual([batchId]);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.closingReminderSentAt).toEqual(now);
        });

        it("queues nothing for a file an earlier run already reminded", async () => {
            // Arrange
            const now = new Date();
            const { organizationId } =
                await createConcedentWithEndedBatch("Repeat");
            await runProcedureBatchClosingReminder(now);
            enqueueProcedureBatchClosingReminderEmailsMock.mockClear();

            // Act
            const summary = await runProcedureBatchClosingReminder(
                new Date(now.getTime() + 7 * DAY_MS),
            );

            // Assert
            expect(queuedJobsFor(organizationId)).toEqual([]);
            expect(summary.remindedBatches).toBe(0);
        });

        it("queues the reminder again four weeks after the previous one", async () => {
            // Arrange
            const now = new Date();
            const fourWeeksLater = new Date(now.getTime() + 28 * DAY_MS);
            const { organizationId, batchId } =
                await createConcedentWithEndedBatch("FourWeeks");
            await runProcedureBatchClosingReminder(now);
            enqueueProcedureBatchClosingReminderEmailsMock.mockClear();

            // Act
            await runProcedureBatchClosingReminder(fourWeeksLater);

            // Assert
            const [job] = queuedJobsFor(organizationId);
            expect(job?.batches.map((batch) => batch.id)).toEqual([batchId]);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.closingReminderSentAt).toEqual(fourWeeksLater);
        });

        it("sends to the global administrators directly when the concedent organization is blocked", async () => {
            // Arrange
            const now = new Date();
            const { organizationId, batchId, officerEmail } =
                await createConcedentWithEndedBatch("Blocked");
            await blockOrganization(organizationId);

            // Act
            await runProcedureBatchClosingReminder(now);

            // Assert
            const [job] = queuedJobsFor(organizationId);
            expect(job?.to).toContain(seededSystemAdministrator.email);
            expect(job?.to).not.toContain(officerEmail);
            expect(job?.bcc).toEqual([]);
            expect(job?.batches.map((batch) => batch.id)).toEqual([batchId]);
        });

        it("leaves the file unstamped when neither the concedent nor any global administrator has an address", async () => {
            // Arrange
            const now = new Date();
            const { organizationId, batchId } =
                await createConcedentWithEndedBatch("Unreachable");
            await blockOrganization(organizationId);
            getSystemGlobalAdministratorEmailsMock.mockResolvedValue([]);

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(summary.unreachableConcedents).toBe(1);
            expect(queuedJobsFor(organizationId)).toEqual([]);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.closingReminderSentAt).toBeNull();
        });

        it("rolls back the stamp of a concedent whose e-mail fails to queue and still reminds the next one", async () => {
            // Arrange
            const now = new Date();
            const failing = await createConcedentWithEndedBatch("QueueDown");
            const following = await createConcedentWithEndedBatch("QueueUp");
            enqueueProcedureBatchClosingReminderEmailsMock.mockImplementation(
                async (jobs) => {
                    await enqueueInsideTransaction();
                    if (
                        jobs.some(
                            (job) =>
                                job.concedentOrganizationId ===
                                failing.organizationId,
                        )
                    ) {
                        throw new Error("Queue unavailable.");
                    }
                },
            );

            // Act
            const summary = await runProcedureBatchClosingReminder(now);

            // Assert
            expect(summary.failedConcedents).toBe(1);
            const [failingBatch, followingBatch] = await Promise.all([
                procedureTestingRepository.findBatchById(failing.batchId),
                procedureTestingRepository.findBatchById(following.batchId),
            ]);
            expect(failingBatch?.closingReminderSentAt).toBeNull();
            expect(followingBatch?.closingReminderSentAt).toEqual(now);
            const [followingJob] = queuedJobsFor(following.organizationId);
            expect(followingJob?.batches.map((batch) => batch.id)).toEqual([
                following.batchId,
            ]);
        });
    });
});
