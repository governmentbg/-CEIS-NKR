import "server-only";

import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    type CultureType,
    defaultCulture,
} from "@/building-blocks/domain/culture-type";
import type { SendTemplatedEmailInput } from "@/building-blocks/infrastructure/emails";
import { createApplicationUrl } from "@/building-blocks/infrastructure/environment";
import { OrganizationInvitationEmail } from "@/emails";

export type CreateOrganizationInvitationEmailInput = {
    readonly invitationEmail: string;
    readonly invitationId: string;
    readonly locale?: CultureType;
    readonly organizationName: string;
};

export async function createOrganizationInvitationEmail({
    invitationEmail,
    invitationId,
    locale = defaultCulture,
    organizationName,
}: CreateOrganizationInvitationEmailInput): Promise<SendTemplatedEmailInput> {
    const invitation = str.core.emails.organizationInvitation;
    const invitationUrl = createApplicationUrl(`/invitation/${invitationId}`);
    const t = await getTranslator(locale);

    return {
        subject: t(invitation.subject, { organizationName }),
        template: (
            <OrganizationInvitationEmail
                bodyText={t(invitation.body, { organizationName })}
                footerText={t(invitation.footer)}
                invitationLinkLabel={t(invitation.invitationLink)}
                invitationUrl={invitationUrl}
                locale={locale}
                productName={t(str.core.productName)}
                title={t(invitation.title)}
                viewInvitationLabel={t(invitation.viewInvitation)}
            />
        ),
        to: invitationEmail,
    };
}
