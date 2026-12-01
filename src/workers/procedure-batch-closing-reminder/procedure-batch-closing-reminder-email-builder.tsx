import "server-only";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import type { SendTemplatedEmailInput } from "@/building-blocks/infrastructure/emails";
import { createApplicationUrl } from "@/building-blocks/infrastructure/environment";
import { ProcedureBatchClosingReminderEmail } from "@/emails";
import type { ProcedureBatchClosingReminderEmailJob } from "./procedure-batch-closing-reminder-email-job";

export async function createProcedureBatchClosingReminderEmail({
    concedentName,
    to,
    bcc,
    batches,
}: ProcedureBatchClosingReminderEmailJob): Promise<SendTemplatedEmailInput> {
    const reminderEmail = str.procedures.batch.closingReminderEmail;
    const t = await getTranslator(defaultCulture);

    return {
        subject: t(reminderEmail.subject),
        template: (
            <ProcedureBatchClosingReminderEmail
                batches={batches.map((batch) => ({
                    id: batch.id,
                    batchLabel: t(reminderEmail.batchLabel, {
                        publicationNumber: batch.publicationNumber,
                    }),
                    concessionName: batch.concessionName,
                    url: createApplicationUrl(
                        `/concedent/${batch.concedentOrganizationId}/procedures/${batch.latestProcedureId}/batch`,
                    ),
                }))}
                footerText={t(reminderEmail.footer)}
                introText={t(reminderEmail.intro, { concedentName })}
                locale={defaultCulture}
                productName={t(str.core.productName)}
                title={t(reminderEmail.title)}
                viewBatchLabel={t(reminderEmail.viewBatchLabel)}
            />
        ),
        to,
        bcc: bcc.length > 0 ? bcc : undefined,
    };
}
