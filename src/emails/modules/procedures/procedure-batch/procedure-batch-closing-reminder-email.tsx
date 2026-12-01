import { Fragment } from "react";
import { Link, Text } from "react-email";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    emailBodyText,
    emailLink,
    emailTable,
    emailTableStackedLinkCell,
    emailTableStackedNameCell,
} from "../../../_components/email-class-names";
import { EmailLayout } from "../../../_components/email-layout";

type ProcedureBatchClosingReminderEmailRow = {
    readonly id: string;
    readonly batchLabel: string;
    readonly concessionName: string;
    readonly url: string;
};

export type ProcedureBatchClosingReminderEmailProps = {
    readonly locale: CultureType;
    readonly productName: string;
    readonly title: string;
    readonly introText: string;
    readonly footerText: string;
    readonly viewBatchLabel: string;
    readonly batches: readonly ProcedureBatchClosingReminderEmailRow[];
};

export default function ProcedureBatchClosingReminderEmail({
    locale,
    productName,
    title,
    introText,
    footerText,
    viewBatchLabel,
    batches,
}: ProcedureBatchClosingReminderEmailProps) {
    return (
        <EmailLayout
            footerText={footerText}
            locale={locale}
            previewText={introText}
            productName={productName}
            title={title}
        >
            <Text className={emailBodyText}>{introText}</Text>

            <table className={emailTable}>
                <tbody>
                    {batches.map((batch) => (
                        <Fragment key={batch.id}>
                            <tr>
                                <td className={emailTableStackedNameCell}>
                                    <Text className="m-0 font-bold text-sm text-blacks-700 leading-5">
                                        {batch.batchLabel}
                                    </Text>
                                    <Text className="m-0 text-sm text-blacks-700 leading-5">
                                        {batch.concessionName}
                                    </Text>
                                </td>
                            </tr>
                            <tr>
                                <td className={emailTableStackedLinkCell}>
                                    <Link
                                        href={batch.url}
                                        className={emailLink}
                                    >
                                        {viewBatchLabel}
                                    </Link>
                                </td>
                            </tr>
                        </Fragment>
                    ))}
                </tbody>
            </table>
        </EmailLayout>
    );
}

ProcedureBatchClosingReminderEmail.PreviewProps = {
    locale: "bg",
    productName: "Национален концесионен регистър",
    title: "Партиди, очакващи приключване",
    introText:
        "Всички процедури в изброените партиди на Община Варна са приключени или прекратени, но партидите все още не са приключени. Прикачете документ за приключване и приключете всяка от тях.",
    footerText:
        "Национален концесионен регистър. Напомнянето се изпраща на всеки четири седмици, докато партидата не бъде приключена.",
    viewBatchLabel: "Към партидата",
    batches: [
        {
            id: "1",
            batchLabel: "Партида 1127-371/11.07.2025",
            concessionName: "Концесия за морски плаж „Слънчев бряг“",
            url: "https://www.google.com/",
        },
        {
            id: "2",
            batchLabel: "Партида 1217-402/02.09.2025",
            concessionName: "Концесия за язовир „Тича“",
            url: "https://www.google.com/",
        },
    ],
} satisfies ProcedureBatchClosingReminderEmailProps;
