import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    generateSubscriptionConfirmationCode,
    SubscriptionConfirmation,
} from "../../domain/subscription-confirmation";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

const now = new Date("2026-01-01T00:00:00.000Z");

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
});

afterEach(() => {
    vi.useRealTimers();
});

function issueConfirmation() {
    return SubscriptionConfirmation.issue({
        email: "subscriber@example.test",
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter: { concessionName: "Sunny Beach" },
        canonicalFilterKey: "key-1",
        codeHash: "hash-1",
        ipAddress: "203.0.113.1",
    });
}

describe("generateSubscriptionConfirmationCode", () => {
    describe("success", () => {
        it("returns an 8-digit numeric code", () => {
            // Act
            const code = generateSubscriptionConfirmationCode();

            // Assert
            expect(code).toMatch(/^\d{8}$/);
        });
    });
});

describe("SubscriptionConfirmation.issue", () => {
    describe("success", () => {
        it("creates an unpersisted confirmation with zero attempts sent at the current time", () => {
            // Act
            const confirmation = issueConfirmation();

            // Assert
            expect(confirmation.isPersisted).toBe(false);
            expect(confirmation.attemptCount).toBe(0);
            expect(confirmation.isBlocked).toBe(false);
            expect(confirmation.sentAt).toEqual(now);
        });
    });
});

describe("isWithinResendCooldown", () => {
    describe("success", () => {
        it("returns true immediately after issuing", () => {
            // Arrange
            const confirmation = issueConfirmation();

            // Act
            const result = confirmation.isWithinResendCooldown(new Date());

            // Assert
            expect(result).toBe(true);
        });

        it("returns false once the two-minute cooldown has elapsed", () => {
            // Arrange
            const confirmation = issueConfirmation();
            const afterCooldown = new Date(now.getTime() + 2 * 60 * 1000 + 1);

            // Act
            const result = confirmation.isWithinResendCooldown(afterCooldown);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("isExpired", () => {
    describe("success", () => {
        it("returns false immediately after issuing", () => {
            // Arrange
            const confirmation = issueConfirmation();

            // Act
            const result = confirmation.isExpired(new Date());

            // Assert
            expect(result).toBe(false);
        });

        it("returns false one millisecond before the thirty-minute expiry", () => {
            // Arrange
            const confirmation = issueConfirmation();
            const beforeExpiry = new Date(now.getTime() + 30 * 60 * 1000 - 1);

            // Act
            const result = confirmation.isExpired(beforeExpiry);

            // Assert
            expect(result).toBe(false);
        });

        it("returns true exactly at the thirty-minute expiry", () => {
            // Arrange
            const confirmation = issueConfirmation();
            const atExpiry = new Date(now.getTime() + 30 * 60 * 1000);

            // Act
            const result = confirmation.isExpired(atExpiry);

            // Assert
            expect(result).toBe(true);
        });
    });
});

describe("recordFailedAttempt", () => {
    describe("success", () => {
        it("increments the attempt count and blocks once it reaches five", () => {
            // Arrange
            const confirmation = issueConfirmation();

            // Act
            for (let index = 0; index < 5; index += 1) {
                confirmation.recordFailedAttempt();
            }

            // Assert
            expect(confirmation.attemptCount).toBe(5);
            expect(confirmation.isBlocked).toBe(true);
        });
    });
});

describe("regenerate", () => {
    describe("success", () => {
        it("replaces the code and staged filter and resets the attempt count", () => {
            // Arrange
            const confirmation = issueConfirmation();
            confirmation.recordFailedAttempt();
            const regeneratedAt = new Date(now.getTime() + 5 * 60 * 1000);
            vi.setSystemTime(regeneratedAt);

            // Act
            confirmation.regenerate({
                locale: "en",
                type: SubscriptionFilterType.ProcedureChanges,
                filter: {
                    procedureId: "11111111-1111-1111-1111-111111111111",
                },
                canonicalFilterKey: "key-2",
                codeHash: "hash-2",
                ipAddress: "203.0.113.2",
            });

            // Assert
            expect(confirmation.locale).toBe("en");
            expect(confirmation.type).toBe(
                SubscriptionFilterType.ProcedureChanges,
            );
            expect(confirmation.canonicalFilterKey).toBe("key-2");
            expect(confirmation.codeHash).toBe("hash-2");
            expect(confirmation.ipAddress).toBe("203.0.113.2");
            expect(confirmation.attemptCount).toBe(0);
            expect(confirmation.sentAt).toEqual(regeneratedAt);
        });
    });
});

describe("markSendFailed", () => {
    describe("success", () => {
        it("records that the outstanding code was not delivered", () => {
            // Arrange
            const confirmation = issueConfirmation();

            // Act
            confirmation.markSendFailed();

            // Assert
            expect(confirmation.lastSendFailed).toBe(true);
        });
    });
});

describe("refreshStagedFilter", () => {
    describe("success", () => {
        it("updates the staged filter without touching the code, attempts, or sentAt", () => {
            // Arrange
            const confirmation = issueConfirmation();
            confirmation.recordFailedAttempt();

            // Act
            confirmation.refreshStagedFilter({
                locale: "en",
                type: SubscriptionFilterType.ProcedureChanges,
                filter: {
                    procedureId: "11111111-1111-1111-1111-111111111111",
                },
                canonicalFilterKey: "key-2",
            });

            // Assert
            expect(confirmation.locale).toBe("en");
            expect(confirmation.canonicalFilterKey).toBe("key-2");
            expect(confirmation.codeHash).toBe("hash-1");
            expect(confirmation.attemptCount).toBe(1);
            expect(confirmation.sentAt).toEqual(now);
        });
    });
});
