import "server-only";

import { getTranslator, str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { SendTemplatedEmailInput } from "@/building-blocks/infrastructure/emails";
import { createApplicationUrl } from "@/building-blocks/infrastructure/environment";
import {
    SubscriptionDigestEmail,
    type SubscriptionDigestEmailRow,
} from "@/emails";
import type { PubliclyVisibleConcessionDto } from "@/modules/concessions";
import type { PubliclyVisibleProcedureDto } from "@/modules/procedures";

export interface CreateSubscriptionDigestEmailInput {
    readonly to: string;
    readonly locale: CultureType;
    readonly emailSubscriptionId: string;
    readonly newProcedures: readonly PubliclyVisibleProcedureDto[];
    readonly changedProcedures: readonly PubliclyVisibleProcedureDto[];
    readonly newConcessions: readonly PubliclyVisibleConcessionDto[];
    readonly changedConcessions: readonly PubliclyVisibleConcessionDto[];
}

export async function createSubscriptionDigestEmail({
    to,
    locale,
    emailSubscriptionId,
    newProcedures,
    changedProcedures,
    newConcessions,
    changedConcessions,
}: CreateSubscriptionDigestEmailInput): Promise<SendTemplatedEmailInput> {
    const digestEmail = str.subscriptions.digestEmail;
    const t = await getTranslator(locale);

    return {
        subject: t(digestEmail.subject),
        template: (
            <SubscriptionDigestEmail
                changedConcessions={changedConcessions.map(toConcessionRow)}
                changedConcessionsHeading={t(
                    digestEmail.changedConcessionsHeading,
                )}
                changedProcedures={changedProcedures.map(toProcedureRow)}
                changedProceduresHeading={t(
                    digestEmail.changedProceduresHeading,
                )}
                footerText={t(digestEmail.footer)}
                introText={t(digestEmail.intro)}
                locale={locale}
                manageSubscriptionsLabel={t(
                    digestEmail.manageSubscriptionsLabel,
                )}
                manageSubscriptionsUrl={createApplicationUrl(
                    `/subscriptions/manage/${emailSubscriptionId}`,
                )}
                newConcessions={newConcessions.map(toConcessionRow)}
                newConcessionsHeading={t(digestEmail.newConcessionsHeading)}
                newProcedures={newProcedures.map(toProcedureRow)}
                newProceduresHeading={t(digestEmail.newProceduresHeading)}
                productName={t(str.core.productName)}
                title={t(digestEmail.title)}
                viewConcessionLabel={t(digestEmail.viewConcessionLabel)}
                viewProcedureLabel={t(digestEmail.viewProcedureLabel)}
            />
        ),
        to,
    };
}

function toProcedureRow(
    procedure: PubliclyVisibleProcedureDto,
): SubscriptionDigestEmailRow {
    return {
        id: procedure.id,
        name: procedure.concessionName,
        url: createApplicationUrl(`/procedures/${procedure.id}`),
    };
}

function toConcessionRow(
    concession: PubliclyVisibleConcessionDto,
): SubscriptionDigestEmailRow {
    return {
        id: concession.id,
        name: concession.concessionName,
        url: createApplicationUrl(`/concessions/${concession.id}`),
    };
}
