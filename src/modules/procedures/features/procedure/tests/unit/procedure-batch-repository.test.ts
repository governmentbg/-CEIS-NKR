import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as database from "@/building-blocks/infrastructure/database";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";

const batchId = "019ee082-2000-7000-a92b-02af505a2bb6";

const findUniqueMock = vi.fn();
const queryRawMock = vi.fn();

let getDatabaseClientMock: MockInstance<typeof database.getDatabaseClient>;

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock = vi.spyOn(database, "getDatabaseClient");
    getDatabaseClientMock.mockReturnValue({
        procedureBatch: { findUnique: findUniqueMock },
        $queryRaw: queryRawMock,
    } as unknown as ReturnType<typeof database.getDatabaseClient>);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("procedureBatchRepository", () => {
    describe("success", () => {
        it("returns null when no registry file has the id", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const batch = await procedureBatchRepository.findById(batchId);

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { id: batchId },
            });
            expect(batch).toBeNull();
        });

        it("returns null when the registry file row is absent under its lock", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const batch =
                await procedureBatchRepository.findByIdForUpdate(batchId);

            // Assert
            expect(queryRawMock).toHaveBeenCalledTimes(1);
            expect(findUniqueMock).not.toHaveBeenCalled();
            expect(batch).toBeNull();
        });
    });
});
