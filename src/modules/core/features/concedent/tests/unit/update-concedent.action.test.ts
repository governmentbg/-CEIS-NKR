import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { requirePermissions: vi.fn() },
    }),
);
vi.mock("../../application/update-concedent/update-concedent", () => ({
    updateConcedentUseCase: vi.fn(),
}));
vi.mock("../../infrastructure/concedent-repository", () => ({
    concedentRepository: {
        findById: vi.fn(),
        findContactDetails: vi.fn(),
    },
}));

import { revalidatePath } from "next/cache";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { updateConcedentUseCase } from "../../application/update-concedent/update-concedent";
import { updateConcedentAction } from "../../application/update-concedent/update-concedent.action";
import { concedentRepository } from "../../infrastructure/concedent-repository";

const revalidatePathMock = vi.mocked(revalidatePath);
const updateUseCaseMock = vi.mocked(updateConcedentUseCase);
const findByIdMock = vi.mocked(concedentRepository.findById);
const findContactDetailsMock = vi.mocked(
    concedentRepository.findContactDetails,
);

const concedentId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";

const input = { concedentId, contactDetails: [] };

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue({
        id: concedentId,
        organizationId,
    } as never);
    findContactDetailsMock.mockResolvedValue([{}] as never);
});

describe("updateConcedentAction", () => {
    describe("failure", () => {
        it("returns the use case failure without revalidating the concedent pages", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.validation,
                messageKeyword: "concedent.rejected",
                issues: [],
            });
            updateUseCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await updateConcedentAction(input);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
