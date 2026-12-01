import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { featureFlagsMock } = vi.hoisted(() => ({
    featureFlagsMock: { canParticipateInMultipleOrganizations: false },
}));

vi.mock("@/building-blocks/application/feature-flags", () => ({
    featureFlags: featureFlagsMock,
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogActorContext: {
        runWithActor: vi.fn(async (_actor: unknown, work: () => unknown) =>
            work(),
        ),
    },
    applicationLogModuleType: { organization: "organization" },
    applicationLogOperationType: {
        acceptOrganizationInvitation: "acceptOrganizationInvitation",
    },
    logCurrentUserOperation: vi.fn(),
}));
vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationService: {
        getRequiredCurrentUserContext: vi.fn(),
        requireNotBlockedOrganization: vi.fn(),
    },
    organizationService: {
        addOrganizationMember: vi.fn(),
        setActiveOrganization: vi.fn(),
    },
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/http", () => ({
    getRequestIpAddress: vi.fn(async () => null),
}));
vi.mock("../../infrastructure/organization-read-only-repository", () => ({
    organizationReadOnlyRepository: {
        findOrganizationTypeById: vi.fn(),
        isUserAlreadyEmployee: vi.fn(async () => false),
    },
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        findInvitationById: vi.fn(),
        updatePendingInvitation: vi.fn(),
    },
}));
vi.mock("../../routing/organization-workspace-routing", () => ({
    getWorkspacePathForOrganizationType: vi.fn(
        () => "/concedent/organization/profile",
    ),
}));

import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    authorizationService,
    organizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { acceptOrganizationInvitationUseCase } from "../../application/accept-organization-invitation/accept-organization-invitation";
import { Invitation } from "../../domain/invitation";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationRepository } from "../../infrastructure/organization-repository";

const invitationId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";
const currentUserId = "33333333-3333-7333-8333-333333333333";
const role = "concedentAdministrator";
const now = new Date("2026-10-14T08:30:00.000Z");

function buildInvitation() {
    return new Invitation({
        id: invitationId,
        email: "invitee@example.test",
        inviterId: "44444444-4444-7444-8444-444444444444",
        organizationId,
        role,
        status: invitationStatus.pending,
        expiresAt: new Date("2026-10-28T08:30:00.000Z"),
    });
}

const findInvitationMock = vi.mocked(organizationRepository.findInvitationById);
const updatePendingMock = vi.mocked(
    organizationRepository.updatePendingInvitation,
);
const findTypeMock = vi.mocked(
    organizationReadOnlyRepository.findOrganizationTypeById,
);
const isUserAlreadyEmployeeMock = vi.mocked(
    organizationReadOnlyRepository.isUserAlreadyEmployee,
);
const addMemberMock = vi.mocked(organizationService.addOrganizationMember);
const setActiveMock = vi.mocked(organizationService.setActiveOrganization);
const requireNotBlockedMock = vi.mocked(
    authorizationService.requireNotBlockedOrganization,
);

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.clearAllMocks();
    featureFlagsMock.canParticipateInMultipleOrganizations = false;
    vi.mocked(
        authorizationService.getRequiredCurrentUserContext,
    ).mockResolvedValue({ id: currentUserId } as never);
    findInvitationMock.mockResolvedValue(buildInvitation() as never);
    findTypeMock.mockResolvedValue(OrganizationType.Concedent);
    isUserAlreadyEmployeeMock.mockResolvedValue(false);
    updatePendingMock.mockResolvedValue(true);
    addMemberMock.mockResolvedValue(success() as never);
    setActiveMock.mockResolvedValue(success() as never);
    requireNotBlockedMock.mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("acceptOrganizationInvitationUseCase", () => {
    describe("success", () => {
        it("skips the already-employee check when multiple organizations are allowed", async () => {
            // Arrange
            featureFlagsMock.canParticipateInMultipleOrganizations = true;

            // Act
            const result = await acceptOrganizationInvitationUseCase({
                invitationId,
            } as never);

            // Assert
            expectSuccessResult(result);
            expect(isUserAlreadyEmployeeMock).not.toHaveBeenCalled();
            expect(result.value.workspacePath).toBe(
                "/concedent/organization/profile",
            );
        });
    });

    describe("failure", () => {
        it("reports not-found when the inviting organization no longer exists", async () => {
            // Arrange
            findTypeMock.mockResolvedValue(null);

            // Act
            const result = await acceptOrganizationInvitationUseCase({
                invitationId,
            } as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(updatePendingMock).not.toHaveBeenCalled();
        });

        it("reports a state failure when the invitation can no longer be accepted", async () => {
            // Arrange
            updatePendingMock.mockResolvedValue(false);

            // Act
            const result = await acceptOrganizationInvitationUseCase({
                invitationId,
            } as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(addMemberMock).not.toHaveBeenCalled();
        });

        it("returns the membership failure without activating the organization", async () => {
            // Arrange
            const membershipFailure = failure({
                kind: failureKind.state,
                messageKeyword: "membership.rejected",
            });
            addMemberMock.mockResolvedValue(membershipFailure as never);

            // Act
            const result = await acceptOrganizationInvitationUseCase({
                invitationId,
            } as never);

            // Assert
            expect(result).toBe(membershipFailure);
            expect(setActiveMock).not.toHaveBeenCalled();
        });

        it("returns the active-organization failure after the membership is committed", async () => {
            // Arrange
            const activationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "activation.rejected",
            });
            setActiveMock.mockResolvedValue(activationFailure as never);

            // Act
            const result = await acceptOrganizationInvitationUseCase({
                invitationId,
            } as never);

            // Assert
            expect(result).toBe(activationFailure);
            expect(addMemberMock).toHaveBeenCalledTimes(1);
        });
    });
});
