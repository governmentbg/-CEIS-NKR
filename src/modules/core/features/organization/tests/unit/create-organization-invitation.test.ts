import { beforeEach, describe, expect, it, vi } from "vitest";

const { featureFlagsMock } = vi.hoisted(() => ({
    featureFlagsMock: { canParticipateInMultipleOrganizations: false },
}));

vi.mock("@/building-blocks/application/feature-flags", () => ({
    featureFlags: featureFlagsMock,
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { organization: "organization" },
    applicationLogOperationType: {
        createOrganizationInvitation: "createOrganizationInvitation",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: <T>(work: () => Promise<T>) => work(),
    }),
);
vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: vi.fn() },
}));
vi.mock("../../infrastructure/organization-read-only-repository", () => ({
    organizationReadOnlyRepository: {
        findOrganizationTypeById: vi.fn(),
        isEmailAlreadyEmployee: vi.fn(async () => false),
        hasValidInvitation: vi.fn(async () => false),
    },
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        createInvitation: vi.fn(),
    },
}));

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createOrganizationInvitationUseCase } from "../../application/create-organization-invitation/create-organization-invitation";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationRepository } from "../../infrastructure/organization-repository";

const findOrganizationTypeMock = vi.mocked(
    organizationReadOnlyRepository.findOrganizationTypeById,
);
const isEmailAlreadyEmployeeMock = vi.mocked(
    organizationReadOnlyRepository.isEmailAlreadyEmployee,
);
const createInvitationMock = vi.mocked(organizationRepository.createInvitation);

const organizationId = "11111111-1111-7111-8111-111111111111";
const inviterId = "22222222-2222-7222-8222-222222222222";

const input = {
    email: "officer@example.com",
    roles: [authorizationRoleNames.organizationOfficer],
    organizationId,
    inviterId,
} as never;

beforeEach(() => {
    vi.clearAllMocks();
    featureFlagsMock.canParticipateInMultipleOrganizations = false;
    findOrganizationTypeMock.mockResolvedValue(OrganizationType.Concedent);
    isEmailAlreadyEmployeeMock.mockResolvedValue(false);
});

describe("createOrganizationInvitationUseCase", () => {
    describe("success", () => {
        it("skips the already-employee check when multiple organizations are allowed", async () => {
            // Arrange
            featureFlagsMock.canParticipateInMultipleOrganizations = true;

            // Act
            const result = await createOrganizationInvitationUseCase(input);

            // Assert
            expectSuccessResult(result);
            expect(isEmailAlreadyEmployeeMock).not.toHaveBeenCalled();
            expect(createInvitationMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("reports not-found and invites nobody when the organization does not exist", async () => {
            // Arrange
            findOrganizationTypeMock.mockResolvedValue(null);

            // Act
            const result = await createOrganizationInvitationUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createInvitationMock).not.toHaveBeenCalled();
        });
    });
});
