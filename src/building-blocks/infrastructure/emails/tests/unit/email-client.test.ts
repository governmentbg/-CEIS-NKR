import { beforeEach, describe, expect, it, vi } from "vitest";

const { createTransportMock, sendMailMock, verifyMock } = vi.hoisted(() => {
    const sendMailMock = vi.fn();
    const verifyMock = vi.fn();

    return {
        createTransportMock: vi.fn(() => ({
            sendMail: sendMailMock,
            verify: verifyMock,
        })),
        sendMailMock,
        verifyMock,
    };
});

vi.mock("nodemailer", () => ({
    default: {
        createTransport: createTransportMock,
    },
}));

import { createEmailClient } from "../../email-client";

const host = "smtp.registry.test";
const port = 587;
const authentication = { password: "secret-pass", username: "smtp-user" };
const defaultFrom = { address: "no-reply@registry.test", name: "Registry" };
const recipient = "citizen@example.test";
const sentMessageInfo = {
    accepted: [recipient],
    messageId: "<message-1@registry.test>",
    rejected: [],
    response: "250 OK",
};

beforeEach(() => {
    vi.clearAllMocks();
    sendMailMock.mockResolvedValue(sentMessageInfo);
    verifyMock.mockResolvedValue(true);
});

describe("createEmailClient", () => {
    describe("success", () => {
        it("creates an authenticated transport that requires TLS by default", () => {
            // Arrange
            const configuration = { authentication, host, name: "nkr", port };

            // Act
            createEmailClient(configuration);

            // Assert
            expect(createTransportMock).toHaveBeenCalledWith({
                auth: {
                    pass: authentication.password,
                    user: authentication.username,
                },
                host,
                name: "nkr",
                port,
                requireTLS: true,
                secure: false,
            });
        });

        it("creates an unauthenticated transport that does not require TLS by default", () => {
            // Arrange
            const configuration = { host, port };

            // Act
            createEmailClient(configuration);

            // Assert
            expect(createTransportMock).toHaveBeenCalledWith({
                auth: undefined,
                host,
                name: undefined,
                port,
                requireTLS: false,
                secure: false,
            });
        });

        it("uses implicit TLS on port 465 when secure is not configured", () => {
            // Arrange
            const configuration = { host, port: 465 };

            // Act
            createEmailClient(configuration);

            // Assert
            expect(createTransportMock).toHaveBeenCalledWith(
                expect.objectContaining({ port: 465, secure: true }),
            );
        });

        it("honours explicit secure and requireTls settings over the defaults", () => {
            // Arrange
            const configuration = {
                authentication,
                host,
                port: 465,
                requireTls: false,
                secure: false,
            };

            // Act
            createEmailClient(configuration);

            // Assert
            expect(createTransportMock).toHaveBeenCalledWith(
                expect.objectContaining({ requireTLS: false, secure: false }),
            );
        });

        it("sends with the default sender and maps the transport result", async () => {
            // Arrange
            const client = createEmailClient({ defaultFrom, host, port });
            const message = {
                html: "<p>Hi</p>",
                subject: "Notice",
                text: "Hi",
                to: recipient,
            };

            // Act
            const result = await client.sendEmail(message);

            // Assert
            expect(sendMailMock).toHaveBeenCalledWith({
                attachments: undefined,
                bcc: undefined,
                cc: undefined,
                from: { address: defaultFrom.address, name: defaultFrom.name },
                html: message.html,
                replyTo: undefined,
                subject: message.subject,
                text: message.text,
                to: { address: recipient, name: "" },
            });
            expect(result).toEqual({
                accepted: [recipient],
                messageId: sentMessageInfo.messageId,
                rejected: [],
                response: sentMessageInfo.response,
            });
        });

        it("prefers the message sender over the default sender and maps every address field", async () => {
            // Arrange
            const client = createEmailClient({ defaultFrom, host, port });
            const from = { address: "clerk@registry.test", name: "Clerk" };
            const replyTo = "reply@registry.test";
            const copy = { address: "copy@registry.test", name: "Copy" };
            const blindCopy = "audit@registry.test";
            const attachment = {
                content: "report",
                contentType: "text/plain",
                filename: "report.txt",
            };
            const message = {
                attachments: [attachment],
                bcc: blindCopy,
                cc: [copy, recipient],
                from,
                replyTo,
                subject: "Report",
                to: [recipient],
            };

            // Act
            await client.sendEmail(message);

            // Assert
            expect(sendMailMock).toHaveBeenCalledWith({
                attachments: [
                    {
                        content: attachment.content,
                        contentType: attachment.contentType,
                        filename: attachment.filename,
                    },
                ],
                bcc: { address: blindCopy, name: "" },
                cc: [
                    { address: copy.address, name: copy.name },
                    { address: recipient, name: "" },
                ],
                from: { address: from.address, name: from.name },
                html: undefined,
                replyTo: { address: replyTo, name: "" },
                subject: message.subject,
                text: undefined,
                to: [{ address: recipient, name: "" }],
            });
        });

        it("maps an address object without a display name to an empty name", async () => {
            // Arrange
            const client = createEmailClient({ defaultFrom, host, port });
            const recipientWithoutName = { address: recipient };

            // Act
            await client.sendEmail({
                subject: "Notice",
                to: recipientWithoutName,
            });

            // Assert
            expect(sendMailMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: { address: recipient, name: "" },
                }),
            );
        });

        it("returns empty recipient lists when the transport omits them", async () => {
            // Arrange
            const client = createEmailClient({ defaultFrom, host, port });
            sendMailMock.mockResolvedValue({
                messageId: sentMessageInfo.messageId,
            });

            // Act
            const result = await client.sendEmail({
                subject: "Notice",
                to: recipient,
            });

            // Assert
            expect(result).toEqual({
                accepted: [],
                messageId: sentMessageInfo.messageId,
                rejected: [],
                response: undefined,
            });
        });

        it("verifies the transport connection", async () => {
            // Arrange
            const client = createEmailClient({ host, port });

            // Act
            await client.verify();

            // Assert
            expect(verifyMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("rejects a message when neither the message nor the client has a sender", async () => {
            // Arrange
            const client = createEmailClient({ host, port });

            // Act
            const sending = client.sendEmail({
                subject: "Notice",
                to: recipient,
            });

            // Assert
            await expect(sending).rejects.toThrow(
                "Email sender must be provided.",
            );
            expect(sendMailMock).not.toHaveBeenCalled();
        });

        it("propagates a transport failure", async () => {
            // Arrange
            const client = createEmailClient({ defaultFrom, host, port });
            const transportError = new Error("SMTP unavailable");
            sendMailMock.mockRejectedValue(transportError);

            // Act
            const sending = client.sendEmail({
                subject: "Notice",
                to: recipient,
            });

            // Assert
            await expect(sending).rejects.toBe(transportError);
        });

        it("propagates a failed connection verification", async () => {
            // Arrange
            const client = createEmailClient({ host, port });
            const verifyError = new Error("connect ECONNREFUSED");
            verifyMock.mockRejectedValue(verifyError);

            // Act
            const verification = client.verify();

            // Assert
            await expect(verification).rejects.toBe(verifyError);
        });
    });
});
