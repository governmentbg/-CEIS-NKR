import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization")
        >()),
        getTranslator: vi.fn(async () => (keyword: unknown) => String(keyword)),
        getRequestLocale: vi.fn(async () => "bg"),
    }),
);
vi.mock(
    "../../infrastructure/public-concession-register-read-only-repository",
    () => ({
        publicConcessionRegisterReadOnlyRepository: {
            findAllForExport: vi.fn(),
        },
    }),
);

import { formatDate } from "@/building-blocks/application/format";
import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { exportPublicConcessionsRegisterToCsv } from "../../application/export-public-concessions-register/export-public-concessions-register";
import { publicConcessionExportRowLimit } from "../../domain/public-concession-register-query";
import { publicConcessionRegisterReadOnlyRepository } from "../../infrastructure/public-concession-register-read-only-repository";

const findAllForExportMock = vi.mocked(
    publicConcessionRegisterReadOnlyRepository.findAllForExport,
);

const openedAt = new Date("2026-02-04T10:00:00.000Z");
const contractSignedOn = new Date("2026-03-01T00:00:00.000Z");

function buildItem(
    overrides: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        id: "11111111-1111-7111-8111-111111111111",
        publicationNumber: "2026/0001",
        openedAt,
        procedure: null,
        status: "published",
        isAboveEuropeanThreshold: null,
        concessionName: "Плажове",
        concedentType: null,
        isJointConcession: false,
        concessionSubjectType: "works",
        concedentName: "Община Тестова",
        jointConcedentNames: [],
        concessionaireName: "Фирма ЕООД",
        placesOfPerformance: [],
        contractSignedOn: null,
        contractStartsOn: null,
        terminatedOn: null,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("exportPublicConcessionsRegisterToCsv", () => {
    describe("success", () => {
        it("exports every matching notice without truncation within the row limit", async () => {
            // Arrange
            findAllForExportMock.mockResolvedValue([buildItem()] as never);

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({});

            // Assert
            expect(result.isTruncated).toBe(false);
            expect(String(result.content)).toContain("2026/0001");
            expect(String(result.content)).not.toContain(
                str.concessions.publicRegister.export.truncatedNotice,
            );
        });

        it("trims the rows to the cap and prepends the truncation notice when the sentinel row is present", async () => {
            // Arrange
            const rows = Array.from(
                { length: publicConcessionExportRowLimit + 1 },
                (_, index) => buildItem({ publicationNumber: `2026/${index}` }),
            );
            findAllForExportMock.mockResolvedValue(rows as never);

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({});

            // Assert
            expect(result.isTruncated).toBe(true);
            const content = String(result.content);
            expect(content).toContain(
                str.concessions.publicRegister.export.truncatedNotice,
            );
            expect(content).toContain(
                `2026/${publicConcessionExportRowLimit - 1}`,
            );
            expect(content).not.toContain(
                `2026/${publicConcessionExportRowLimit}`,
            );
        });

        it("writes the no-data copy as the opening date of a migrated concession without a published award notice", async () => {
            // Arrange
            findAllForExportMock.mockResolvedValue([
                buildItem({ openedAt: null }),
            ] as never);

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({});

            // Assert
            const content = String(result.content);
            expect(content).toContain(str.common.migratedRecord.noData);
            expect(content).not.toContain(formatDate(openedAt));
        });

        it("writes the recorded contract, start and termination dates and the European threshold of a notice", async () => {
            // Arrange
            findAllForExportMock.mockResolvedValue([
                buildItem({
                    isAboveEuropeanThreshold: true,
                    concedentType: ConcedentType.Municipal,
                    contractSignedOn,
                    contractStartsOn: contractSignedOn,
                    terminatedOn: contractSignedOn,
                }),
            ] as never);

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({});

            // Assert
            const content = String(result.content);
            expect(content).toContain(formatDate(contractSignedOn));
            expect(content).toContain(
                str.concessions.publicRegister.euThreshold.above,
            );
        });
    });
});
