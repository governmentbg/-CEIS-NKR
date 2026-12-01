import { beforeEach, describe, expect, it, vi } from "vitest";

const { featureFlagsMock } = vi.hoisted(() => ({
    featureFlagsMock: { canParticipateInMultipleOrganizations: false },
}));

vi.mock("@/building-blocks/application/feature-flags", () => ({
    featureFlags: featureFlagsMock,
}));
vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            getRequiredCurrentUserContext: vi.fn(async () => ({
                id: "11111111-1111-7111-8111-111111111111",
            })),
        },
    }),
);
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
vi.mock(
    "../../../organization/infrastructure/organization-read-only-repository",
    () => ({
        organizationReadOnlyRepository: {
            isEmailAlreadyEmployee: vi.fn(async () => false),
        },
    }),
);
vi.mock("../../../organization/infrastructure/organization-repository", () => ({
    organizationRepository: {
        create: vi.fn(),
        createInvitation: vi.fn(),
    },
}));
vi.mock("../../infrastructure/concedent-repository", () => ({
    concedentRepository: {
        create: vi.fn(),
        createContactDetails: vi.fn(),
    },
}));

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { organizationReadOnlyRepository } from "../../../organization/infrastructure/organization-read-only-repository";
import { createConcedentUseCase } from "../../application/create-concedent/create-concedent";
import type { CreateConcedentInput } from "../../application/create-concedent/create-concedent.validation";

const isEmailAlreadyEmployeeMock = vi.mocked(
    organizationReadOnlyRepository.isEmailAlreadyEmployee,
);

const validInput: CreateConcedentInput = {
    concedentName: "Община Тестова",
    concedentType: ConcedentType.Municipal,
    invitationEmail: "officer@example.com",
    organizationName: "Община Тестова",
};

beforeEach(() => {
    vi.clearAllMocks();
    featureFlagsMock.canParticipateInMultipleOrganizations = false;
    isEmailAlreadyEmployeeMock.mockResolvedValue(false);
});

describe("createConcedentUseCase", () => {
    describe("success", () => {
        it("skips the already-employee check when multiple organizations are allowed", async () => {
            // Arrange
            featureFlagsMock.canParticipateInMultipleOrganizations = true;

            // Act
            const result = await createConcedentUseCase(validInput);

            // Assert
            expectSuccessResult(result);
            expect(isEmailAlreadyEmployeeMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("returns the organization failure for an organization name that is blank", async () => {
            // Arrange
            const input = { ...validInput, organizationName: "   " };

            // Act
            const result = await createConcedentUseCase(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("returns the concedent failure for a concedent name that is blank", async () => {
            // Arrange
            const input = { ...validInput, concedentName: "   " };

            // Act
            const result = await createConcedentUseCase(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentName"]],
            });
        });
    });
});
