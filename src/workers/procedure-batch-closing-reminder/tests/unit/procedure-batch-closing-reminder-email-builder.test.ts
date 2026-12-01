import { describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import type { ProcedureBatchClosingReminderRow } from "@/modules/procedures";
import { createProcedureBatchClosingReminderEmail } from "../../procedure-batch-closing-reminder-email-builder";

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => {
        const actual =
            await importOriginal<
                typeof import("@/building-blocks/application/localization")
            >();

        return {
            ...actual,
            getTranslator: () => Promise.resolve((keyword: string) => keyword),
        };
    },
);

const appBaseUrl = process.env.APP_BASE_URL;
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concedentEmail = "concedent@example.test";
const systemAdminEmail = "registry-admin@example.test";

const dueBatch: ProcedureBatchClosingReminderRow = {
    id: "22222222-2222-7222-8222-222222222222",
    publicationNumber: "1127-371/11.07.2025",
    concedentOrganizationId,
    latestProcedureId: "33333333-3333-7333-8333-333333333333",
    concessionName: "Seaside Concession",
};

describe("createProcedureBatchClosingReminderEmail", () => {
    describe("success", () => {
        it("addresses the concedent, copies the system administrator blind and links each file's batch page", async () => {
            // Arrange
            const reminderEmail = str.procedures.batch.closingReminderEmail;

            // Act
            const email = await createProcedureBatchClosingReminderEmail({
                concedentOrganizationId,
                concedentName: "Seaside Municipality",
                to: [concedentEmail],
                bcc: [systemAdminEmail],
                batches: [dueBatch],
            });

            // Assert
            expect(email.to).toEqual([concedentEmail]);
            expect(email.bcc).toEqual([systemAdminEmail]);
            expect(email.subject).toBe(reminderEmail.subject);
            expect(email.template.props).toMatchObject({
                locale: "bg",
                title: reminderEmail.title,
                introText: reminderEmail.intro,
                footerText: reminderEmail.footer,
                viewBatchLabel: reminderEmail.viewBatchLabel,
                batches: [
                    {
                        id: dueBatch.id,
                        batchLabel: reminderEmail.batchLabel,
                        concessionName: dueBatch.concessionName,
                        url: new URL(
                            `/concedent/${concedentOrganizationId}/procedures/${dueBatch.latestProcedureId}/batch`,
                            appBaseUrl,
                        ).toString(),
                    },
                ],
            });
        });

        it("omits BCC when there is no one to copy", async () => {
            // Arrange
            const to = [systemAdminEmail];

            // Act
            const email = await createProcedureBatchClosingReminderEmail({
                concedentOrganizationId,
                concedentName: "Seaside Municipality",
                to,
                bcc: [],
                batches: [dueBatch],
            });

            // Assert
            expect(email.to).toEqual(to);
            expect(email.bcc).toBeUndefined();
        });
    });
});
