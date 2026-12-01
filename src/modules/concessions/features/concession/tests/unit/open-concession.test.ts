import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findByIdForUpdate: vi.fn(),
        update: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

vi.mock("@/building-blocks/infrastructure/publication-numbering", () => ({
    publicationNumberSequenceRepository: {
        nextValue: vi.fn(),
    },
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: vi.fn(),
}));

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { publicationNumberSequenceRepository } from "@/building-blocks/infrastructure/publication-numbering";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { openConcession } from "../../application/open-concession/open-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdForUpdateMock = vi.mocked(concessionRepository.findByIdForUpdate);
const updateMock = vi.mocked(concessionRepository.update);
const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);
const nextSequenceValueMock = vi.mocked(
    publicationNumberSequenceRepository.nextValue,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const publishedAt = new Date("2026-07-11T09:00:00.000Z");
const stateConcedentType = "state";

function buildAwaitingPublication(
    overrides: { publicationNumber?: string | null } = {},
) {
    return {
        id: concessionId,
        status: ConcessionStatus.PendingPublication,
        concedentOrganizationId,
        publicationNumber: null,
        open: vi.fn(() => ({ isSuccess: true })),
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("openConcession", () => {
    describe("success", () => {
        it("opens an already numbered concession without allocating another sequence value", async () => {
            // Arrange
            const concession = buildAwaitingPublication({
                publicationNumber: "BG-2026-000371",
            });
            findByIdForUpdateMock.mockResolvedValue(concession as never);
            getConcedentMock.mockResolvedValue({
                concedentType: stateConcedentType,
            } as never);

            // Act
            const result = await openConcession(concessionId, publishedAt);

            // Assert
            expectSuccessResult(result);
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
            expect(concession.open).toHaveBeenCalledWith({
                concedentType: stateConcedentType,
                sequence: null,
                publishedAt,
            });
            expect(updateMock).toHaveBeenCalledWith(concession);
        });
    });

    describe("failure", () => {
        it("rejects a concession that does not exist", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await openConcession(concessionId, publishedAt);

            // Assert
            expectFailureResult(result);
            expect(result.error).toEqual(
                expect.objectContaining({
                    kind: failureKind.notFound,
                    messageKeyword: str.concessions.errors.notFound,
                }),
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("rejects a concession whose concedent organization does not exist", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(
                buildAwaitingPublication() as never,
            );
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await openConcession(concessionId, publishedAt);

            // Assert
            expectFailureResult(result);
            expect(result.error).toEqual(
                expect.objectContaining({
                    kind: failureKind.notFound,
                    messageKeyword: str.concessions.errors.notFound,
                }),
            );
            expect(nextSequenceValueMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
