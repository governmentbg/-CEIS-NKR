import "server-only";

import type { ReactElement } from "react";
import {
    createEmailClient,
    type EmailClient,
    type SendEmailMessage,
} from "./email-client";
import { renderEmailTemplate } from "./email-renderer";

export type SendTemplatedEmailInput = Omit<
    SendEmailMessage,
    "html" | "text"
> & {
    readonly prettyHtml?: boolean;
    readonly template: ReactElement;
};

export type EmailService = {
    sendEmail(input: SendTemplatedEmailInput): Promise<void>;
    verifyConnection(): Promise<void>;
};

export type EmailServiceConfiguration = {
    readonly client: EmailClient;
};

const globalForEmailService = globalThis as unknown as {
    emailService?: EmailService;
};

export function getEmailService(): EmailService {
    globalForEmailService.emailService ??= createEmailService({
        client: createEmailClientFromEnvironment(),
    });

    return globalForEmailService.emailService;
}

function createEmailService({
    client,
}: EmailServiceConfiguration): EmailService {
    return {
        async sendEmail({
            prettyHtml,
            template,
            ...message
        }: SendTemplatedEmailInput): Promise<void> {
            const renderedEmail = await renderEmailTemplate({
                prettyHtml,
                template,
            });

            await client.sendEmail({
                ...message,
                html: renderedEmail.html,
                text: renderedEmail.text,
            });
        },

        verifyConnection(): Promise<void> {
            return client.verify();
        },
    };
}

function createEmailClientFromEnvironment(): EmailClient {
    const username = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD?.trim();

    if ((username && !password) || (!username && password)) {
        throw new Error(
            "SMTP_USER and SMTP_PASSWORD must be configured together.",
        );
    }

    return createEmailClient({
        authentication:
            username && password
                ? {
                      password,
                      username,
                  }
                : undefined,
        defaultFrom: {
            address: process.env.SMTP_FROM_ADDRESS ?? "",
            name: process.env.SMTP_FROM_NAME || undefined,
        },
        host: process.env.SMTP_HOST ?? "",
        port: parseEnvironmentInteger(process.env.SMTP_PORT),
        secure: parseEnvironmentBoolean(process.env.SMTP_SECURE) ?? false,
    });
}

function parseEnvironmentInteger(value: string | undefined): number {
    const parsedValue = Number.parseInt(value ?? "", 10);

    if (!Number.isInteger(parsedValue)) {
        throw new Error("Expected integer environment value.");
    }

    return parsedValue;
}

function parseEnvironmentBoolean(value: string | undefined): boolean | null {
    if (!value) {
        return null;
    }

    const normalizedValue = value.trim().toLowerCase();

    if (["1", "true", "yes"].includes(normalizedValue)) {
        return true;
    }

    if (["0", "false", "no"].includes(normalizedValue)) {
        return false;
    }

    throw new Error(`Expected boolean environment value, received "${value}".`);
}
