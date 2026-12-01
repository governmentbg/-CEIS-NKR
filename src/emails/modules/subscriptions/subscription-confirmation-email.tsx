import { Text } from "react-email";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { EmailLayout } from "../../_components/email-layout";

export type SubscriptionConfirmationEmailProps = {
    readonly locale: CultureType;
    readonly productName: string;
    readonly title: string;
    readonly previewText: string;
    readonly footerText: string;
    readonly introText: string;
    readonly code: string;
};

export default function SubscriptionConfirmationEmail({
    locale,
    productName,
    title,
    previewText,
    footerText,
    introText,
    code,
}: SubscriptionConfirmationEmailProps) {
    return (
        <EmailLayout
            footerText={footerText}
            locale={locale}
            previewText={previewText}
            productName={productName}
            title={title}
        >
            <Text className="m-0 mb-6 text-base text-blacks-700 leading-6">
                {introText}
            </Text>
            <Text className="m-0 rounded border border-blue-100 border-solid bg-blue-50 px-4 py-3 text-center font-bold text-3xl text-blue-500 tracking-[0.3em]">
                {code}
            </Text>
        </EmailLayout>
    );
}

SubscriptionConfirmationEmail.PreviewProps = {
    locale: "bg",
    productName: "Национален концесионен регистър",
    title: "Потвърдете абонамента си",
    previewText: "Кодът за потвърждение на абонамента ви е в писмото.",
    footerText:
        "Получавате този имейл, защото някой е заявил потвърждение на абонамент на публичния сайт на Националния регистър на концесиите.",
    introText:
        "Използвайте кода по-долу, за да потвърдите абонамента на своя имейл. Ако не сте заявили това, можете спокойно да игнорирате този имейл.",
    code: "48213076",
} satisfies SubscriptionConfirmationEmailProps;
