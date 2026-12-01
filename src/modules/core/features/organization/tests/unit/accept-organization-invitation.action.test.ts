import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../application/accept-organization-invitation/accept-organization-invitation",
    () => ({ acceptOrganizationInvitationUseCase: vi.fn() }),
);

import { expectFailureResult } from "@/tests/default-assertions";
import { acceptOrganizationInvitationUseCase } from "../../application/accept-organization-invitation/accept-organization-invitation";
import { acceptOrganizationInvitationAction } from "../../application/accept-organization-invitation/accept-organization-invitation.action";

const useCaseMock = vi.mocked(acceptOrganizationInvitationUseCase);

describe("acceptOrganizationInvitationAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("rejects invalid input before accepting the invitation", async () => {
            // Arrange
            const invalidInput = {} as never;

            // Act
            const result =
                await acceptOrganizationInvitationAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(useCaseMock).not.toHaveBeenCalled();
        });
    });
});
