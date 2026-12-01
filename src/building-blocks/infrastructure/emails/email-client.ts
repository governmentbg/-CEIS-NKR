import "server-only";

import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";

export type EmailAddress = string | EmailAddressObject;

export type EmailAddressObject = {
    readonly address: string;
    readonly name?: string;
};

export type EmailAttachment = {
    readonly content: Buffer | string;
    readonly contentType?: string;
    readonly filename: string;
};

export type EmailClientAuthentication = {
    readonly password: string;
    readonly username: string;
};

export type EmailClientConfiguration = {
    readonly authentication?: EmailClientAuthentication;
    readonly defaultFrom?: EmailAddress;
    readonly host: string;
    readonly name?: string;
    readonly port: number;
    readonly requireTls?: boolean;
    readonly secure?: boolean;
};

export type SendEmailMessage = {
    readonly attachments?: readonly EmailAttachment[];
    readonly bcc?: EmailAddress | readonly EmailAddress[];
    readonly cc?: EmailAddress | readonly EmailAddress[];
    readonly from?: EmailAddress;
    readonly html?: string;
    readonly replyTo?: EmailAddress;
    readonly subject: string;
    readonly text?: string;
    readonly to: EmailAddress | readonly EmailAddress[];
};

export type SendEmailResult = {
    readonly accepted: readonly string[];
    readonly messageId: string;
    readonly rejected: readonly string[];
    readonly response?: string;
};

export type EmailClient = {
    sendEmail(message: SendEmailMessage): Promise<SendEmailResult>;
    verify(): Promise<void>;
};

export function createEmailClient(
    configuration: EmailClientConfiguration,
): EmailClient {
    const transporter = nodemailer.createTransport({
        auth: configuration.authentication
            ? {
                  pass: configuration.authentication.password,
                  user: configuration.authentication.username,
              }
            : undefined,
        host: configuration.host,
        name: configuration.name,
        port: configuration.port,
        requireTLS:
            configuration.requireTls ?? Boolean(configuration.authentication),
        secure: configuration.secure ?? configuration.port === 465,
    });

    return createTransportEmailClient(transporter, configuration.defaultFrom);
}

function createTransportEmailClient(
    transporter: Mail<SMTPTransport.SentMessageInfo>,
    defaultFrom: EmailAddress | undefined,
): EmailClient {
    return {
        async sendEmail(message: SendEmailMessage): Promise<SendEmailResult> {
            const from = message.from ?? defaultFrom;

            if (!from) {
                throw new Error("Email sender must be provided.");
            }

            const result = await transporter.sendMail({
                attachments: message.attachments?.map(toMailAttachment),
                bcc: toMailAddresses(message.bcc),
                cc: toMailAddresses(message.cc),
                from: toMailAddress(from),
                html: message.html,
                replyTo: message.replyTo
                    ? toMailAddress(message.replyTo)
                    : undefined,
                subject: message.subject,
                text: message.text,
                to: toMailAddresses(message.to),
            });

            return {
                accepted: toStringList(result.accepted),
                messageId: result.messageId,
                rejected: toStringList(result.rejected),
                response: result.response,
            };
        },

        async verify(): Promise<void> {
            await transporter.verify();
        },
    };
}

function toMailAddress(address: EmailAddress): Mail.Address {
    if (typeof address === "string") {
        return {
            address,
            name: "",
        };
    }

    return {
        address: address.address,
        name: address.name ?? "",
    };
}

function toMailAddresses(
    addresses: EmailAddress | readonly EmailAddress[] | undefined,
): Mail.Address | Mail.Address[] | undefined {
    if (!addresses) {
        return undefined;
    }

    if (isEmailAddressList(addresses)) {
        return addresses.map(toMailAddress);
    }

    return toMailAddress(addresses);
}

function isEmailAddressList(
    value: EmailAddress | readonly EmailAddress[],
): value is readonly EmailAddress[] {
    return Array.isArray(value);
}

function toMailAttachment(attachment: EmailAttachment): Mail.Attachment {
    return {
        content: attachment.content,
        contentType: attachment.contentType,
        filename: attachment.filename,
    };
}

function toStringList(
    values: readonly unknown[] | undefined,
): readonly string[] {
    return values?.map(String) ?? [];
}
