import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createEmailClientMock, sendEmailMock } = vi.hoisted(() => ({
    createEmailClientMock: vi.fn(),
    sendEmailMock: vi.fn(),
}));

vi.mock("../../email-client", () => ({
    createEmailClient: createEmailClientMock,
}));

import { getEmailService } from "../../email-service";

type GlobalWithEmailService = {
    emailService?: unknown;
};

const globalWithEmailService = globalThis as unknown as GlobalWithEmailService;

const environmentKeys = [
    "SMTP_FROM_ADDRESS",
    "SMTP_FROM_NAME",
    "SMTP_HOST",
    "SMTP_PASSWORD",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_USER",
] as const;

type EnvironmentKey = (typeof environmentKeys)[number];

const smtpHost = "smtp.registry.test";
const smtpPort = "587";
const fromAddress = "no-reply@registry.test";
const fromName = "Registry";
const smtpUser = "smtp-user";
const smtpPassword = "smtp-secret";

function configureEnvironment(
    overrides: Partial<Record<EnvironmentKey, string | undefined>>,
): void {
    const values: Partial<Record<EnvironmentKey, string | undefined>> = {
        SMTP_FROM_ADDRESS: fromAddress,
        SMTP_HOST: smtpHost,
        SMTP_PORT: smtpPort,
        ...overrides,
    };

    for (const key of environmentKeys) {
        vi.stubEnv(key, values[key]);
    }
}

function createdEmailClientConfiguration(): unknown {
    return createEmailClientMock.mock.calls[0]?.[0];
}

beforeEach(() => {
    vi.clearAllMocks();
    delete globalWithEmailService.emailService;
    createEmailClientMock.mockReturnValue({
        sendEmail: sendEmailMock,
        verify: vi.fn(),
    });
    sendEmailMock.mockResolvedValue({
        accepted: [],
        messageId: "<id>",
        rejected: [],
    });
    configureEnvironment({});
});

afterEach(() => {
    delete globalWithEmailService.emailService;
    vi.unstubAllEnvs();
});

describe("getEmailService", () => {
    describe("success", () => {
        it("creates the client from environment variables with authentication and sender name", () => {
            // Arrange
            configureEnvironment({
                SMTP_FROM_NAME: fromName,
                SMTP_PASSWORD: smtpPassword,
                SMTP_SECURE: "yes",
                SMTP_USER: smtpUser,
            });

            // Act
            getEmailService();

            // Assert
            expect(createEmailClientMock).toHaveBeenCalledWith({
                authentication: { password: smtpPassword, username: smtpUser },
                defaultFrom: { address: fromAddress, name: fromName },
                host: smtpHost,
                port: 587,
                secure: true,
            });
        });

        it("creates an unauthenticated client without a sender name when the name is empty", () => {
            // Arrange
            configureEnvironment({ SMTP_SECURE: "0" });

            // Act
            getEmailService();

            // Assert
            expect(createEmailClientMock).toHaveBeenCalledWith({
                authentication: undefined,
                defaultFrom: { address: fromAddress, name: undefined },
                host: smtpHost,
                port: 587,
                secure: false,
            });
        });

        it("uses an empty host and sender address when they are unset", () => {
            // Arrange
            configureEnvironment({
                SMTP_FROM_ADDRESS: undefined,
                SMTP_HOST: undefined,
            });

            // Act
            getEmailService();

            // Assert
            expect(createdEmailClientConfiguration()).toEqual(
                expect.objectContaining({
                    defaultFrom: { address: "", name: undefined },
                    host: "",
                }),
            );
        });

        it("reads a boolean secure flag written in any letter case with surrounding spaces", () => {
            // Arrange
            configureEnvironment({ SMTP_SECURE: " TRUE " });

            // Act
            getEmailService();

            // Assert
            expect(createdEmailClientConfiguration()).toEqual(
                expect.objectContaining({ secure: true }),
            );
        });

        it("reuses the cached service on later calls", () => {
            // Arrange
            const firstService = getEmailService();

            // Act
            const secondService = getEmailService();

            // Assert
            expect(secondService).toBe(firstService);
            expect(createEmailClientMock).toHaveBeenCalledTimes(1);
        });

        it("renders the template and sends the rendered html and text through the client", async () => {
            // Arrange
            const service = getEmailService();
            const template = createElement("p", null, "Your decision is ready");
            const subject = "Decision";
            const to = "citizen@example.test";

            // Act
            await service.sendEmail({ subject, template, to });

            // Assert
            expect(sendEmailMock).toHaveBeenCalledWith({
                html: expect.stringContaining("<p>Your decision is ready</p>"),
                subject,
                text: "Your decision is ready",
                to,
            });
        });

        it("forwards the addressing fields with the rendered html when pretty printing is requested", async () => {
            // Arrange
            const service = getEmailService();
            const template = createElement(
                "div",
                null,
                createElement("p", null, "Body"),
            );
            const message = {
                cc: "copy@registry.test",
                from: "clerk@registry.test",
                subject: "Notice",
                to: ["citizen@example.test"],
            };

            // Act
            await service.sendEmail({
                ...message,
                prettyHtml: true,
                template,
            });

            // Assert
            expect(sendEmailMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    cc: message.cc,
                    from: message.from,
                    html: expect.stringContaining("<p>Body</p>"),
                    subject: message.subject,
                    to: message.to,
                }),
            );
        });
    });

    describe("failure", () => {
        it("rejects when only the SMTP user is configured", () => {
            // Arrange
            configureEnvironment({ SMTP_USER: smtpUser });

            // Act
            const create = () => getEmailService();

            // Assert
            expect(create).toThrow(
                "SMTP_USER and SMTP_PASSWORD must be configured together.",
            );
        });

        it("rejects when only the SMTP password is configured", () => {
            // Arrange
            configureEnvironment({ SMTP_PASSWORD: smtpPassword });

            // Act
            const create = () => getEmailService();

            // Assert
            expect(create).toThrow(
                "SMTP_USER and SMTP_PASSWORD must be configured together.",
            );
        });

        it("rejects a port that is not an integer", () => {
            // Arrange
            configureEnvironment({ SMTP_PORT: "submission" });

            // Act
            const create = () => getEmailService();

            // Assert
            expect(create).toThrow("Expected integer environment value.");
        });

        it("rejects an unset port", () => {
            // Arrange
            configureEnvironment({ SMTP_PORT: undefined });

            // Act
            const create = () => getEmailService();

            // Assert
            expect(create).toThrow("Expected integer environment value.");
        });

        it("rejects a secure flag that is not a recognised boolean", () => {
            // Arrange
            const secureFlag = "sometimes";
            configureEnvironment({ SMTP_SECURE: secureFlag });

            // Act
            const create = () => getEmailService();

            // Assert
            expect(create).toThrow(
                `Expected boolean environment value, received "${secureFlag}".`,
            );
        });
    });
});
