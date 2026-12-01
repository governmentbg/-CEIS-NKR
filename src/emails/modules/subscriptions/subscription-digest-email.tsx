import { Fragment } from "react";
import { Link, Text } from "react-email";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    emailLink,
    emailSectionHeading,
    emailTable,
    emailTableStackedLinkCell,
    emailTableStackedNameCell,
} from "../../_components/email-class-names";
import { EmailLayout } from "../../_components/email-layout";

export type SubscriptionDigestEmailRow = {
    readonly id: string;
    readonly name: string;
    readonly url: string;
};

export type SubscriptionDigestEmailProps = {
    readonly locale: CultureType;
    readonly productName: string;
    readonly title: string;
    readonly footerText: string;
    readonly introText: string;
    readonly newProceduresHeading: string;
    readonly changedProceduresHeading: string;
    readonly viewProcedureLabel: string;
    readonly newProcedures: readonly SubscriptionDigestEmailRow[];
    readonly changedProcedures: readonly SubscriptionDigestEmailRow[];
    readonly newConcessionsHeading: string;
    readonly changedConcessionsHeading: string;
    readonly viewConcessionLabel: string;
    readonly newConcessions: readonly SubscriptionDigestEmailRow[];
    readonly changedConcessions: readonly SubscriptionDigestEmailRow[];
    readonly manageSubscriptionsLabel: string;
    readonly manageSubscriptionsUrl: string;
};

export default function SubscriptionDigestEmail({
    locale,
    productName,
    title,
    footerText,
    introText,
    newProceduresHeading,
    changedProceduresHeading,
    viewProcedureLabel,
    newProcedures,
    changedProcedures,
    newConcessionsHeading,
    changedConcessionsHeading,
    viewConcessionLabel,
    newConcessions,
    changedConcessions,
    manageSubscriptionsLabel,
    manageSubscriptionsUrl,
}: SubscriptionDigestEmailProps) {
    return (
        <EmailLayout
            footerText={footerText}
            locale={locale}
            previewText={introText}
            productName={productName}
            title={title}
        >
            <Text className="m-0 mb-3 text-base text-blacks-700 leading-6">
                {introText}
            </Text>

            {newProcedures.length > 0 && (
                <DigestRowsTable
                    heading={newProceduresHeading}
                    rows={newProcedures}
                    viewLabel={viewProcedureLabel}
                />
            )}

            {changedProcedures.length > 0 && (
                <DigestRowsTable
                    heading={changedProceduresHeading}
                    rows={changedProcedures}
                    viewLabel={viewProcedureLabel}
                />
            )}

            {newConcessions.length > 0 && (
                <DigestRowsTable
                    heading={newConcessionsHeading}
                    rows={newConcessions}
                    viewLabel={viewConcessionLabel}
                />
            )}

            {changedConcessions.length > 0 && (
                <DigestRowsTable
                    heading={changedConcessionsHeading}
                    rows={changedConcessions}
                    viewLabel={viewConcessionLabel}
                />
            )}

            <Text className="m-0 mt-6 text-base text-blacks-700 leading-6">
                <Link href={manageSubscriptionsUrl} className={emailLink}>
                    {manageSubscriptionsLabel}
                </Link>
            </Text>
        </EmailLayout>
    );
}

function DigestRowsTable({
    heading,
    rows,
    viewLabel,
}: {
    readonly heading: string;
    readonly rows: readonly SubscriptionDigestEmailRow[];
    readonly viewLabel: string;
}) {
    return (
        <>
            <Text className={emailSectionHeading}>{heading}</Text>
            <table className={emailTable}>
                <tbody>
                    {rows.map((row) => (
                        <Fragment key={row.id}>
                            <tr>
                                <td className={emailTableStackedNameCell}>
                                    {row.name}
                                </td>
                            </tr>
                            <tr>
                                <td className={emailTableStackedLinkCell}>
                                    <Link href={row.url} className={emailLink}>
                                        {viewLabel}
                                    </Link>
                                </td>
                            </tr>
                        </Fragment>
                    ))}
                </tbody>
            </table>
        </>
    );
}

SubscriptionDigestEmail.PreviewProps = {
    locale: "bg",
    productName: "Национален концесионен регистър",
    title: "Национален регистър на концесиите",
    footerText:
        "Получавате този имейл, защото сте се абонирали на публичния сайт на Националния регистър на концесиите.",
    introText:
        "Ето обобщение на промените, отговарящи на вашите абонаменти през последния ден.",
    newProceduresHeading: "Нови процедури",
    changedProceduresHeading: "Актуализирани процедури",
    viewProcedureLabel: "Преглед на процедурата",
    newProcedures: [
        {
            id: "1",
            name: "Концесия за морски плаж „Слънчев бряг“",
            url: "https://www.google.com/",
        },
    ],
    changedProcedures: [
        {
            id: "2",
            name: "Концесия за добив на подземни богатства",
            url: "https://www.google.com/",
        },
    ],
    newConcessionsHeading: "Нови концесии",
    changedConcessionsHeading: "Актуализирани концесии",
    viewConcessionLabel: "Преглед на концесията",
    newConcessions: [
        {
            id: "3",
            name: "Концесия за язовир „Тича“",
            url: "https://www.google.com/",
        },
    ],
    changedConcessions: [
        {
            id: "4",
            name: "Концесия за добив на минерална вода",
            url: "https://www.google.com/",
        },
    ],
    manageSubscriptionsLabel: "Управление на абонаментите",
    manageSubscriptionsUrl: "https://www.google.com/",
} satisfies SubscriptionDigestEmailProps;
