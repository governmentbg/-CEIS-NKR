import type { ReactNode } from "react";
import {
    Body,
    Container,
    Head,
    Heading,
    Hr,
    Html,
    Preview,
    Section,
    Tailwind,
    Text,
} from "react-email";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { emailTailwindConfig } from "./email-tailwind-config";

export type EmailLayoutProps = {
    readonly children: ReactNode;
    readonly footerText: string;
    readonly locale: CultureType;
    readonly previewText: string;
    readonly productName: string;
    readonly title: string;
};

export function EmailLayout({
    children,
    footerText,
    locale,
    previewText,
    productName,
    title,
}: EmailLayoutProps) {
    return (
        <Html lang={locale}>
            <Head />
            <Preview>{previewText}</Preview>
            <Tailwind config={emailTailwindConfig}>
                <Body className="m-0 bg-blue-50 p-0 font-sans text-blue-900">
                    <Section className="bg-blue-50 px-4 py-10">
                        <Container className="mx-auto w-full max-w-140 border rounded border-solid border-blue-100 bg-white shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
                            <Section className="border-0 border-b border-solid border-blue-100 px-6 py-7">
                                <Text className="m-0 font-bold text-sm text-blacks-600 uppercase leading-4">
                                    {productName}
                                </Text>
                            </Section>

                            <Section className="p-6">
                                <Heading
                                    as="h1"
                                    className="m-0 mb-8 font-bold text-[30px] text-blue-500 leading-9"
                                >
                                    {title}
                                </Heading>
                                {children}
                            </Section>

                            <Hr className="m-0 border-blue-100" />

                            <Section className="px-6 py-5">
                                <Text className="m-0 text-[11px] text-blacks-600 leading-4.5">
                                    {footerText}
                                </Text>
                            </Section>
                        </Container>
                    </Section>
                </Body>
            </Tailwind>
        </Html>
    );
}
