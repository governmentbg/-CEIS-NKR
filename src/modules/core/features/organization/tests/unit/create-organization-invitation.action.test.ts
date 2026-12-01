import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../application/create-organization-invitation/create-organization-invitation",
    () => ({ createOrganizationInvitationUseCase: vi.fn() }),
);
vi.mock("../../application/revalidate-employee-management-paths", () => ({
    revalidateEmployeeManagementPaths: vi.fn(),
}));
vi.mock("../../organization-authorization-service", () => ({
    organizationAuthorizationService: {
        requireCreateInvitations: vi.fn(),
    },
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            getRequiredCurrentUserContext: vi.fn(async () => ({
                id: "33333333-3333-7333-8333-333333333333",
            })),
        },
    }),
);

import { failure, failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { createOrganizationInvitationUseCase } from "../../application/create-organization-invitation/create-organization-invitation";
import { createOrganizationInvitationAction } from "../../application/create-organization-invitation/create-organization-invitation.action";
import { revalidateEmployeeManagementPaths } from "../../application/revalidate-employee-management-paths";
import { organizationAuthorizationService } from "../../organization-authorization-service";

const useCaseMock = vi.mocked(createOrganizationInvitationUseCase);
const revalidateMock = vi.mocked(revalidateEmployeeManagementPaths);
const requireCreateMock = vi.mocked(
    organizationAuthorizationService.requireCreateInvitations,
);

const organizationId = "11111111-1111-7111-8111-111111111111";

const validInput = {
    email: "officer@example.com",
    organizationId,
    roles: [authorizationRoleNames.organizationOfficer],
} as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createOrganizationInvitationAction", () => {
    describe("failure", () => {
        it("returns the use case failure without revalidating the employee pages", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: "invitation.rejected",
            });
            useCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await createOrganizationInvitationAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(requireCreateMock).toHaveBeenCalledWith(organizationId);
            expect(revalidateMock).not.toHaveBeenCalled();
        });

        it("rejects invalid input before authorizing the invitation", async () => {
            // Arrange
            const invalidInput = { email: 42 } as never;

            // Act
            const result =
                await createOrganizationInvitationAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(requireCreateMock).not.toHaveBeenCalled();
            expect(useCaseMock).not.toHaveBeenCalled();
        });
    });
});
