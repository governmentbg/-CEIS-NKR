import { describe, expect, it } from "vitest";

import type { ConcedentProcedureManagersDto } from "@/modules/core";
import type { ProcedureBatchClosingReminderRow } from "@/modules/procedures";
import { groupClosingRemindersByConcedent } from "../../procedure-batch-closing-reminder-recipients";

const systemAdministratorEmail = "registry-admin@example.test";
const maxRecipientsPerEmail = 50;

function batch(
    id: string,
    concedentOrganizationId: string,
): ProcedureBatchClosingReminderRow {
    return {
        id,
        publicationNumber: `1127-${id}/11.07.2025`,
        concedentOrganizationId,
        latestProcedureId: `procedure-${id}`,
        concessionName: `Concession ${id}`,
    };
}

function procedureManagers(
    organizationId: string,
    emails: readonly string[],
): ConcedentProcedureManagersDto {
    return {
        organizationId,
        organizationName: `Organization ${organizationId}`,
        emails,
    };
}

function emailList(prefix: string, count: number): string[] {
    return Array.from(
        { length: count },
        (_, index) => `${prefix}-${index}@example.test`,
    );
}

describe("groupClosingRemindersByConcedent", () => {
    describe("success", () => {
        it("addresses one e-mail per concedent to its procedure managers with the global administrators in BCC", () => {
            // Arrange
            const firstConcedentEmails = [
                "first-officer@example.test",
                "first-deputy@example.test",
            ];
            const secondConcedentEmails = ["second-officer@example.test"];
            const firstBatch = batch("1", "org-1");
            const secondBatch = batch("2", "org-2");
            const thirdBatch = batch("3", "org-1");

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [firstBatch, secondBatch, thirdBatch],
                concedentProcedureManagers: [
                    procedureManagers("org-1", firstConcedentEmails),
                    procedureManagers("org-2", secondConcedentEmails),
                ],
                systemAdministratorEmails: [systemAdministratorEmail],
            });

            // Assert
            expect(reminders).toEqual([
                {
                    concedentOrganizationId: "org-1",
                    concedentName: "Organization org-1",
                    emails: [
                        {
                            to: firstConcedentEmails,
                            bcc: [systemAdministratorEmail],
                        },
                    ],
                    batches: [firstBatch, thirdBatch],
                },
                {
                    concedentOrganizationId: "org-2",
                    concedentName: "Organization org-2",
                    emails: [
                        {
                            to: secondConcedentEmails,
                            bcc: [systemAdministratorEmail],
                        },
                    ],
                    batches: [secondBatch],
                },
            ]);
        });

        it("leaves out a repeated address and an administrator address equal to a procedure manager's", () => {
            // Arrange
            const officerEmail = "officer@example.test";
            const sharedEmail = "shared@example.test";

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [batch("1", "org-1")],
                concedentProcedureManagers: [
                    procedureManagers("org-1", [
                        officerEmail,
                        officerEmail.toUpperCase(),
                        sharedEmail,
                    ]),
                ],
                systemAdministratorEmails: [
                    systemAdministratorEmail,
                    systemAdministratorEmail.toUpperCase(),
                    sharedEmail.toUpperCase(),
                ],
            });

            // Assert
            expect(reminders[0]?.emails).toEqual([
                {
                    to: [officerEmail, sharedEmail],
                    bcc: [systemAdministratorEmail],
                },
            ]);
        });

        it("splits a recipient list over the per-message limit into several e-mails that each reach a recipient once", () => {
            // Arrange
            const officerEmails = emailList("officer", 60);
            const administratorEmails = emailList("administrator", 2);

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [batch("1", "org-1")],
                concedentProcedureManagers: [
                    procedureManagers("org-1", officerEmails),
                ],
                systemAdministratorEmails: administratorEmails,
            });

            // Assert
            expect(reminders[0]?.emails).toEqual([
                {
                    to: officerEmails.slice(0, maxRecipientsPerEmail),
                    bcc: [],
                },
                {
                    to: officerEmails.slice(maxRecipientsPerEmail),
                    bcc: administratorEmails,
                },
            ]);
        });

        it("addresses an overflow e-mail that holds only global administrators to them directly", () => {
            // Arrange
            const officerEmails = emailList("officer", maxRecipientsPerEmail);
            const administratorEmails = emailList("administrator", 2);

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [batch("1", "org-1")],
                concedentProcedureManagers: [
                    procedureManagers("org-1", officerEmails),
                ],
                systemAdministratorEmails: administratorEmails,
            });

            // Assert
            expect(reminders[0]?.emails).toEqual([
                { to: officerEmails, bcc: [] },
                { to: administratorEmails, bcc: [] },
            ]);
        });

        it("sends to the global administrators directly when the concedent has no procedure manager", () => {
            // Arrange
            const unreachableBatch = batch("1", "org-1");

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [unreachableBatch],
                concedentProcedureManagers: [procedureManagers("org-1", [])],
                systemAdministratorEmails: [systemAdministratorEmail],
            });

            // Assert
            expect(reminders[0]?.emails).toEqual([
                { to: [systemAdministratorEmail], bcc: [] },
            ]);
            expect(reminders[0]?.batches).toEqual([unreachableBatch]);
        });

        it("returns no e-mail when neither a procedure manager nor any global administrator has an address", () => {
            // Arrange
            const unreachableBatch = batch("1", "org-1");

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [unreachableBatch],
                concedentProcedureManagers: [procedureManagers("org-1", [])],
                systemAdministratorEmails: [],
            });

            // Assert
            expect(reminders[0]?.emails).toEqual([]);
            expect(reminders[0]?.batches).toEqual([unreachableBatch]);
        });

        it("names a concedent that was not found by an empty name", () => {
            // Arrange
            const batchWithoutConcedent = batch("1", "org-missing");

            // Act
            const reminders = groupClosingRemindersByConcedent({
                batches: [batchWithoutConcedent],
                concedentProcedureManagers: [],
                systemAdministratorEmails: [systemAdministratorEmail],
            });

            // Assert
            expect(reminders[0]?.concedentName).toBe("");
            expect(reminders[0]?.emails).toEqual([
                { to: [systemAdministratorEmail], bcc: [] },
            ]);
        });
    });
});
