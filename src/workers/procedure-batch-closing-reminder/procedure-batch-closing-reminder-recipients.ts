import type { ConcedentProcedureManagersDto } from "@/modules/core";
import type { ProcedureBatchClosingReminderRow } from "@/modules/procedures";

// RFC 5321 only obliges an SMTP server to accept 100 recipients per message,
// and relays such as Amazon SES refuse more than 50. Nodemailer still resolves
// when the server rejects only some of them, so an over-long list would drop
// recipients without an error; splitting it keeps every one of them reached.
const maxRecipientsPerEmail = 50;

interface ProcedureBatchClosingReminderRecipients {
    readonly to: readonly string[];
    readonly bcc: readonly string[];
}

export interface ConcedentClosingReminder {
    readonly concedentOrganizationId: string;
    readonly concedentName: string;
    readonly emails: readonly ProcedureBatchClosingReminderRecipients[];
    readonly batches: readonly ProcedureBatchClosingReminderRow[];
}

interface GroupClosingRemindersByConcedentInput {
    readonly batches: readonly ProcedureBatchClosingReminderRow[];
    readonly concedentProcedureManagers: readonly ConcedentProcedureManagersDto[];
    readonly systemAdministratorEmails: readonly string[];
}

interface Recipient {
    readonly email: string;
    readonly isBlind: boolean;
}

// Each concedent's due files are listed in one e-mail addressed to its
// employees who manage procedures. The global system administrators are copied
// blind, so a concedent never sees their addresses; a concedent with nobody to
// address is still reminded through the administrators, who then receive the
// e-mail directly. A recipient list over the per-message limit is split into
// several identical e-mails, each recipient appearing in exactly one of them.
export function groupClosingRemindersByConcedent({
    batches,
    concedentProcedureManagers,
    systemAdministratorEmails,
}: GroupClosingRemindersByConcedentInput): readonly ConcedentClosingReminder[] {
    const uniqueSystemAdministratorEmails = uniqueEmails(
        systemAdministratorEmails,
    );
    const procedureManagersByOrganizationId = new Map(
        concedentProcedureManagers.map((managers) => [
            managers.organizationId,
            managers,
        ]),
    );
    const batchesByOrganizationId = Map.groupBy(
        batches,
        (batch) => batch.concedentOrganizationId,
    );

    return [...batchesByOrganizationId].map(
        ([concedentOrganizationId, concedentBatches]) => {
            const procedureManagers = procedureManagersByOrganizationId.get(
                concedentOrganizationId,
            );

            return {
                concedentOrganizationId,
                concedentName: procedureManagers?.organizationName ?? "",
                emails: splitIntoEmails(
                    resolveRecipients(
                        procedureManagers?.emails ?? [],
                        uniqueSystemAdministratorEmails,
                    ),
                ),
                batches: concedentBatches,
            };
        },
    );
}

function resolveRecipients(
    concedentEmails: readonly string[],
    uniqueSystemAdministratorEmails: readonly string[],
): readonly Recipient[] {
    const uniqueConcedentEmails = uniqueEmails(concedentEmails);
    const concedentEmailKeys = new Set(uniqueConcedentEmails.map(toEmailKey));
    const blindSystemAdministratorEmails =
        uniqueSystemAdministratorEmails.filter(
            (email) => !concedentEmailKeys.has(toEmailKey(email)),
        );

    return [
        ...uniqueConcedentEmails.map((email) => ({ email, isBlind: false })),
        ...blindSystemAdministratorEmails.map((email) => ({
            email,
            isBlind: true,
        })),
    ];
}

function splitIntoEmails(
    recipients: readonly Recipient[],
): readonly ProcedureBatchClosingReminderRecipients[] {
    const emails: ProcedureBatchClosingReminderRecipients[] = [];

    for (
        let start = 0;
        start < recipients.length;
        start += maxRecipientsPerEmail
    ) {
        emails.push(
            toEmailRecipients(
                recipients.slice(start, start + maxRecipientsPerEmail),
            ),
        );
    }

    return emails;
}

function toEmailRecipients(
    recipients: readonly Recipient[],
): ProcedureBatchClosingReminderRecipients {
    const to = recipients
        .filter((recipient) => !recipient.isBlind)
        .map((recipient) => recipient.email);
    const bcc = recipients
        .filter((recipient) => recipient.isBlind)
        .map((recipient) => recipient.email);

    return to.length > 0 ? { to, bcc } : { to: bcc, bcc: [] };
}

function uniqueEmails(emails: readonly string[]): readonly string[] {
    const seenEmailKeys = new Set<string>();

    return emails.filter((email) => {
        const emailKey = toEmailKey(email);

        if (seenEmailKeys.has(emailKey)) {
            return false;
        }

        seenEmailKeys.add(emailKey);
        return true;
    });
}

function toEmailKey(email: string): string {
    return email.toLowerCase();
}
