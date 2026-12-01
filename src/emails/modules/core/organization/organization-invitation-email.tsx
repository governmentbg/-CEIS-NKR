import { clsx } from "clsx";
import { Button, Link, Text } from "react-email";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    emailBodyText,
    emailButton,
    emailLink,
} from "../../../_components/email-class-names";
import { EmailLayout } from "../../../_components/email-layout";

export type OrganizationInvitationEmailProps = {
    readonly bodyText: string;
    readonly footerText: string;
    readonly invitationLinkLabel: string;
    readonly invitationUrl: string;
    readonly locale: CultureType;
    readonly productName: string;
    readonly title: string;
    readonly viewInvitationLabel: string;
};

export default function OrganizationInvitationEmail({
    bodyText,
    footerText,
    invitationLinkLabel,
    invitationUrl,
    locale,
    productName,
    title,
    viewInvitationLabel,
}: OrganizationInvitationEmailProps) {
    return (
        <EmailLayout
            footerText={footerText}
            locale={locale}
            previewText={bodyText}
            productName={productName}
            title={title}
        >
            <Text className={emailBodyText}>{bodyText}</Text>
            <Text className={clsx(emailBodyText, "wrap-break-word")}>
                {invitationLinkLabel}{" "}
                <Link href={invitationUrl} className={emailLink}>
                    {invitationUrl}
                </Link>
            </Text>

            <Button href={invitationUrl} className={emailButton}>
                {viewInvitationLabel}
            </Button>
        </EmailLayout>
    );
}

OrganizationInvitationEmail.PreviewProps = {
    bodyText:
        "Поканени сте да се присъедините към организация Акме Концесии ЕООД",
    footerText:
        "Национален концесионен регистър. Ако не сте очаквали тази покана, можете да игнорирате този имейл.",
    invitationLinkLabel: "Връзка към поканата:",
    invitationUrl: "https://www.google.com/",
    locale: "bg",
    productName: "Национален концесионен регистър",
    title: "Покана за работно пространство на организация",
    viewInvitationLabel: "Преглед на поканата",
} satisfies OrganizationInvitationEmailProps;
