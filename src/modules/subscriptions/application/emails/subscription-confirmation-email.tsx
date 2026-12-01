import "server-only";

import { getTranslator, str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { SendTemplatedEmailInput } from "@/building-blocks/infrastructure/emails";
import { SubscriptionConfirmationEmail } from "@/emails";

export interface CreateSubscriptionConfirmationEmailInput {
    readonly to: string;
    readonly locale: CultureType;
    readonly code: string;
}

export async function createSubscriptionConfirmationEmail({
    to,
    locale,
    code,
}: CreateSubscriptionConfirmationEmailInput): Promise<SendTemplatedEmailInput> {
    const confirmationEmail = str.subscriptions.confirmationEmail;
    const t = await getTranslator(locale);

    return {
        subject: t(confirmationEmail.subject),
        template: (
            <SubscriptionConfirmationEmail
                code={code}
                footerText={t(confirmationEmail.footer)}
                introText={t(confirmationEmail.intro)}
                locale={locale}
                previewText={t(confirmationEmail.preview)}
                productName={t(str.core.productName)}
                title={t(confirmationEmail.title)}
            />
        ),
        to,
    };
}
