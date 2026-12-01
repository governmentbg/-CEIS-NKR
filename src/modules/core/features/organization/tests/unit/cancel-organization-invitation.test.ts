import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { organization: "organization" },
    applicationLogOperationType: {
        cancelOrganizationInvitation: "cancelOrganizationInvitation",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        updatePendingInvitation: vi.fn(),
    },
}));

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { cancelOrganizationInvitationUseCase } from "../../application/cancel-organization-invitation/cancel-organization-invitation";
import { Invitation } from "../../domain/invitation";
import { organizationRepository } from "../../infrastructure/organization-repository";

const updatePendingInvitationMock = vi.mocked(
    organizationRepository.updatePendingInvitation,
);

const invitationId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";

function buildInvitation() {
    return new Invitation({
        id: invitationId,
        email: "invitee@example.test",
        inviterId: "33333333-3333-7333-8333-333333333333",
        organizationId,
        role: "organizationOfficer",
        status: invitationStatus.pending,
        expiresAt: new Date("2026-10-28T08:30:00.000Z"),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("cancelOrganizationInvitationUseCase", () => {
    describe("failure", () => {
        it("reports a state failure when the invitation is no longer pending in storage", async () => {
            // Arrange
            const invitation = buildInvitation();
            updatePendingInvitationMock.mockResolvedValue(false);

            // Act
            const result =
                await cancelOrganizationInvitationUseCase(invitation);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.invitation.notCancellable,
            );
            expect(updatePendingInvitationMock).toHaveBeenCalledWith(
                invitation,
            );
        });
    });
});
