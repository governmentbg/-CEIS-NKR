import { beforeEach, describe, expect, it, vi } from "vitest";

import { success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { confirmSubscriptionMock } = vi.hoisted(() => ({
    confirmSubscriptionMock: vi.fn(),
}));

vi.mock("../../application/confirm-subscription/confirm-subscription", () => ({
    confirmSubscription: confirmSubscriptionMock,
}));

import { confirmSubscriptionAction } from "../../application/confirm-subscription/confirm-subscription.action";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("confirmSubscriptionAction", () => {
    describe("success", () => {
        it("confirms the subscription with the trimmed, validated email and code", async () => {
            // Arrange
            const email = "subscriber@example.test";
            const code = "12345678";
            const confirmation = success();
            confirmSubscriptionMock.mockResolvedValue(confirmation);

            // Act
            const result = await confirmSubscriptionAction({
                email: `  ${email}  `,
                code: ` ${code} `,
            });

            // Assert
            expect(result).toBe(confirmation);
            expect(confirmSubscriptionMock).toHaveBeenCalledWith({
                email,
                code,
            });
        });
    });

    describe("failure", () => {
        it("returns the validation failure without confirming when the input is invalid", async () => {
            // Arrange
            const input = { email: "not-an-email", code: "12345678" };

            // Act
            const result = await confirmSubscriptionAction(input);

            // Assert
            expectFailureResult(result);
            expect(confirmSubscriptionMock).not.toHaveBeenCalled();
        });
    });
});
