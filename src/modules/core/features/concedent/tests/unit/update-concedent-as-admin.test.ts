import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concedent: "concedent" },
    applicationLogOperationType: {
        updateConcedentAsAdmin: "updateConcedentAsAdmin",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: vi.fn() },
}));
vi.mock("../../../organization", () => ({
    prepareOrganizationRename: vi.fn(),
    commitOrganizationRename: vi.fn(),
}));
vi.mock("../../infrastructure/concedent-repository", () => ({
    concedentRepository: {
        findById: vi.fn(),
        findContactDetails: vi.fn(),
        update: vi.fn(),
        updateContactDetails: vi.fn(),
    },
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { prepareOrganizationRename } from "../../../organization";
import { updateConcedentAsAdminUseCase } from "../../application/update-concedent-as-admin/update-concedent-as-admin";
import { concedentRepository } from "../../infrastructure/concedent-repository";

const findByIdMock = vi.mocked(concedentRepository.findById);
const findContactDetailsMock = vi.mocked(
    concedentRepository.findContactDetails,
);
const updateConcedentMock = vi.mocked(concedentRepository.update);
const prepareRenameMock = vi.mocked(prepareOrganizationRename);

const concedentId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";
const previousOrganizationName = "Община Стара";
const newOrganizationName = "Община Нова";

function buildConcedent(updateResult: unknown = success({ domainEvents: [] })) {
    const concedent = {
        id: concedentId,
        organizationId,
        organizationName: previousOrganizationName,
        update: vi.fn((organizationName: string) => {
            if (
                updateResult &&
                (updateResult as { isSuccess: boolean }).isSuccess
            ) {
                concedent.organizationName = organizationName;
            }

            return updateResult;
        }),
    };

    return concedent;
}

const input = {
    concedentId,
    organizationName: newOrganizationName,
    concedentName: "Община",
    contactDetails: [],
} as never;

beforeEach(() => {
    vi.clearAllMocks();
    findContactDetailsMock.mockResolvedValue([]);
});

describe("updateConcedentAsAdminUseCase", () => {
    describe("failure", () => {
        it("returns the concedent update failure without applying contact details", async () => {
            // Arrange
            const updateFailure = failure({
                kind: failureKind.validation,
                messageKeyword: "concedent.rejected",
                issues: [],
            });
            const concedent = buildConcedent(updateFailure);
            findByIdMock.mockResolvedValue(concedent as never);

            // Act
            const result = await updateConcedentAsAdminUseCase(input);

            // Assert
            expect(result).toBe(updateFailure);
            expect(updateConcedentMock).not.toHaveBeenCalled();
        });

        it("returns the contact-details failure and persists nothing", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(buildConcedent() as never);
            const contactDetailsInput = {
                ...(input as object),
                contactDetails: [{ type: "service" }],
            } as never;

            // Act
            const result =
                await updateConcedentAsAdminUseCase(contactDetailsInput);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["contactDetails"]],
            });
            expect(updateConcedentMock).not.toHaveBeenCalled();
        });

        it("returns the organization rename failure and persists nothing", async () => {
            // Arrange
            const concedent = buildConcedent();
            findByIdMock.mockResolvedValue(concedent as never);
            const renameFailure = failure({
                kind: failureKind.validation,
                messageKeyword: "organization.rejected",
                issues: [],
            });
            prepareRenameMock.mockResolvedValue(renameFailure as never);

            // Act
            const result = await updateConcedentAsAdminUseCase(input);

            // Assert
            expect(result).toBe(renameFailure);
            expect(prepareRenameMock).toHaveBeenCalledWith({
                name: newOrganizationName,
                organizationId,
            });
            expect(updateConcedentMock).not.toHaveBeenCalled();
            expect(concedent.organizationName).toBe(newOrganizationName);
        });
    });
});
