import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { EmailSubscription } from "../../domain/email-subscription";
import { SubscriptionConfirmation } from "../../domain/subscription-confirmation";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashSubscriptionConfirmationCode } from "../../infrastructure/subscription-confirmation-code-hash";

const {
    emailSubscriptionRepositoryMock,
    subscriptionConfirmationRepositoryMock,
    subscriptionConfirmationReadOnlyRepositoryMock,
    isUniqueConstraintViolationMock,
    getEmailServiceMock,
    sendEmailMock,
    createSubscriptionConfirmationEmailMock,
    generateSubscriptionConfirmationCodeMock,
} = vi.hoisted(() => ({
    emailSubscriptionRepositoryMock: {
        findByEmail: vi.fn(),
    },
    subscriptionConfirmationRepositoryMock: {
        findByEmail: vi.fn(),
        save: vi.fn(),
    },
    subscriptionConfirmationReadOnlyRepositoryMock: {
        countRecentByIpAddress: vi.fn(),
    },
    isUniqueConstraintViolationMock: vi.fn(),
    getEmailServiceMock: vi.fn(),
    sendEmailMock: vi.fn(),
    createSubscriptionConfirmationEmailMock: vi.fn(),
    generateSubscriptionConfirmationCodeMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: (operation: () => Promise<unknown>) =>
            operation(),
        isUniqueConstraintViolation: isUniqueConstraintViolationMock,
    }),
);

vi.mock("@/building-blocks/infrastructure/emails", () => ({
    getEmailService: getEmailServiceMock,
}));

vi.mock("../../infrastructure/email-subscription-repository", () => ({
    emailSubscriptionRepository: emailSubscriptionRepositoryMock,
}));

vi.mock("../../infrastructure/subscription-confirmation-repository", () => ({
    subscriptionConfirmationRepository: subscriptionConfirmationRepositoryMock,
}));

vi.mock(
    "../../infrastructure/subscription-confirmation-read-only-repository",
    () => ({
        subscriptionConfirmationReadOnlyRepository:
            subscriptionConfirmationReadOnlyRepositoryMock,
    }),
);

vi.mock("../../application/emails/subscription-confirmation-email", () => ({
    createSubscriptionConfirmationEmail:
        createSubscriptionConfirmationEmailMock,
}));

vi.mock("../../domain/subscription-confirmation", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("../../domain/subscription-confirmation")
    >()),
    generateSubscriptionConfirmationCode:
        generateSubscriptionConfirmationCodeMock,
}));

import { requestSubscriptionConfirmation } from "../../application/request-subscription-confirmation/request-subscription-confirmation";

const email = "subscriber@example.test";
const code = "12345678";
const codeHash = hashSubscriptionConfirmationCode(email, code);
const ipAddress = "203.0.113.7";
const maxConfirmationCodeSendsPerIp = 20;
const canonicalFilterKey = "concession-name-sunny-beach";
const filterInput = { concessionName: "Sunny Beach" };
const confirmationEmail = { to: email, subject: "Confirm" };

function buildInput(overrides: { ipAddress?: string | null } = {}) {
    return {
        email,
        locale: "bg" as const,
        type: SubscriptionFilterType.NewProcedures,
        filter: filterInput,
        canonicalFilterKey,
        ipAddress:
            overrides.ipAddress === undefined ? ipAddress : overrides.ipAddress,
    };
}

function issueConfirmation(
    hash: string = codeHash,
    type: SubscriptionFilterType = SubscriptionFilterType.NewProcedures,
    key: string = canonicalFilterKey,
): SubscriptionConfirmation {
    return SubscriptionConfirmation.issue({
        email,
        locale: "bg",
        type,
        filter: filterInput,
        canonicalFilterKey: key,
        codeHash: hash,
        ipAddress,
    });
}

function createSubscriptionWithFilter(): EmailSubscription {
    const result = EmailSubscription.create({ email, locale: "bg" });
    expectSuccessResult(result);
    result.value.addFilter({
        type: SubscriptionFilterType.NewProcedures,
        filter: filterInput,
        canonicalFilterKey,
    });

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
    isUniqueConstraintViolationMock.mockReturnValue(false);
    generateSubscriptionConfirmationCodeMock.mockReturnValue(code);
    subscriptionConfirmationReadOnlyRepositoryMock.countRecentByIpAddress.mockResolvedValue(
        0,
    );
    emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(null);
    subscriptionConfirmationRepositoryMock.findByEmail.mockResolvedValue(null);
    subscriptionConfirmationRepositoryMock.save.mockResolvedValue(undefined);
    sendEmailMock.mockResolvedValue(undefined);
    getEmailServiceMock.mockReturnValue({ sendEmail: sendEmailMock });
    createSubscriptionConfirmationEmailMock.mockResolvedValue(
        confirmationEmail,
    );
});

afterEach(() => {
    vi.useRealTimers();
});

describe("requestSubscriptionConfirmation", () => {
    describe("success", () => {
        it("reports already confirmed without staging a code when the filter is already subscribed", async () => {
            // Arrange
            emailSubscriptionRepositoryMock.findByEmail.mockResolvedValue(
                createSubscriptionWithFilter(),
            );

            // Act
            const result = await requestSubscriptionConfirmation(buildInput());

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ alreadyConfirmed: true });
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).not.toHaveBeenCalled();
            expect(sendEmailMock).not.toHaveBeenCalled();
        });

        it("stages a new confirmation and sends its code for a first-time request", async () => {
            // Arrange
            const input = buildInput();

            // Act
            const result = await requestSubscriptionConfirmation(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ alreadyConfirmed: false });
            const [saved] =
                subscriptionConfirmationRepositoryMock.save.mock.calls[0];
            expect(saved.email).toBe(email);
            expect(saved.codeHash).toBe(codeHash);
            expect(saved.canonicalFilterKey).toBe(canonicalFilterKey);
            expect(
                createSubscriptionConfirmationEmailMock,
            ).toHaveBeenCalledWith({
                to: email,
                locale: input.locale,
                code,
            });
            expect(sendEmailMock).toHaveBeenCalledWith(confirmationEmail);
        });

        it("reuses the outstanding code without sending again for an identical resend within the cooldown", async () => {
            // Arrange
            const existing = issueConfirmation();
            subscriptionConfirmationRepositoryMock.findByEmail.mockResolvedValue(
                existing,
            );

            // Act
            const result = await requestSubscriptionConfirmation({
                ...buildInput(),
                locale: "en",
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ alreadyConfirmed: false });
            expect(existing.locale).toBe("en");
            expect(existing.codeHash).toBe(codeHash);
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).toHaveBeenCalledWith(existing);
            expect(sendEmailMock).not.toHaveBeenCalled();
        });

        it("issues a fresh code and sends it once the resend cooldown has lapsed", async () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
            const existing = issueConfirmation("previous-hash");
            subscriptionConfirmationRepositoryMock.findByEmail.mockResolvedValue(
                existing,
            );
            vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));

            // Act
            const result = await requestSubscriptionConfirmation(buildInput());

            // Assert
            expectSuccessResult(result);
            expect(existing.codeHash).toBe(codeHash);
            expect(sendEmailMock).toHaveBeenCalledWith(confirmationEmail);
        });

        it("does not apply the IP rate limit when the request carries no IP address", async () => {
            // Arrange
            const input = buildInput({ ipAddress: null });

            // Act
            const result = await requestSubscriptionConfirmation(input);

            // Assert
            expectSuccessResult(result);
            expect(
                subscriptionConfirmationReadOnlyRepositoryMock.countRecentByIpAddress,
            ).not.toHaveBeenCalled();
            expect(sendEmailMock).toHaveBeenCalledWith(confirmationEmail);
        });

        it("retries staging after a concurrent first request wins the unique constraint", async () => {
            // Arrange
            const uniqueViolation = new Error("unique");
            isUniqueConstraintViolationMock.mockReturnValue(true);
            subscriptionConfirmationRepositoryMock.save
                .mockRejectedValueOnce(uniqueViolation)
                .mockResolvedValueOnce(undefined);

            // Act
            const result = await requestSubscriptionConfirmation(buildInput());

            // Assert
            expectSuccessResult(result);
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).toHaveBeenCalledTimes(2);
            expect(sendEmailMock).toHaveBeenCalledWith(confirmationEmail);
        });
    });

    describe("failure", () => {
        it("returns a rate-limited state failure once the IP has sent the maximum number of codes", async () => {
            // Arrange
            subscriptionConfirmationReadOnlyRepositoryMock.countRecentByIpAddress.mockResolvedValue(
                maxConfirmationCodeSendsPerIp,
            );

            // Act
            const result = await requestSubscriptionConfirmation(buildInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.subscriptions.errors.rateLimited,
            );
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).not.toHaveBeenCalled();
            expect(sendEmailMock).not.toHaveBeenCalled();
        });

        it("rethrows a staging error that is not a unique constraint violation", async () => {
            // Arrange
            const databaseError = new Error("connection lost");
            subscriptionConfirmationRepositoryMock.save.mockRejectedValue(
                databaseError,
            );

            // Act
            const requesting = requestSubscriptionConfirmation(buildInput());

            // Assert
            await expect(requesting).rejects.toBe(databaseError);
            expect(sendEmailMock).not.toHaveBeenCalled();
        });

        it("marks the staged code as failed to send and rethrows when the email service rejects", async () => {
            // Arrange
            const stored = issueConfirmation();
            const deliveryError = new Error("smtp down");
            subscriptionConfirmationRepositoryMock.findByEmail
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(stored);
            sendEmailMock.mockRejectedValue(deliveryError);

            // Act
            const requesting = requestSubscriptionConfirmation(buildInput());

            // Assert
            await expect(requesting).rejects.toBe(deliveryError);
            expect(stored.lastSendFailed).toBe(true);
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).toHaveBeenLastCalledWith(stored);
        });

        it("leaves a newer code untouched when the failed send's code was regenerated meanwhile", async () => {
            // Arrange
            const newerCode = issueConfirmation("newer-code-hash");
            const deliveryError = new Error("smtp down");
            subscriptionConfirmationRepositoryMock.findByEmail
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(newerCode);
            sendEmailMock.mockRejectedValue(deliveryError);

            // Act
            const requesting = requestSubscriptionConfirmation(buildInput());

            // Assert
            await expect(requesting).rejects.toBe(deliveryError);
            expect(newerCode.lastSendFailed).toBe(false);
            expect(
                subscriptionConfirmationRepositoryMock.save,
            ).toHaveBeenCalledTimes(1);
        });
    });
});
