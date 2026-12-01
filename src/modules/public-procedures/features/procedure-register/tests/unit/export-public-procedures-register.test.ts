import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatDate } from "@/building-blocks/application/format";
import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { XlsxSheet } from "@/building-blocks/infrastructure/spreadsheet";
import { statusKeywords } from "@/components/common/concession-status-badge-config";
import { ConcessionStatus } from "@/modules/concessions/contract";
import {
    concessionKindKeywords,
    concessionSubjectKeywords,
    procedureTypeKeywords,
    publicProcedureStatusKeywords,
} from "../../components/public-procedure-labels";
import {
    ConcessionKind,
    PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    PublicProcedureStatus,
    PublicProcedureType,
    publicProcedureExportRowLimit,
} from "../../domain/public-procedure-register-query";
import type { PublicProcedureRegisterItem } from "../../infrastructure/models/public-procedure-register-read-models";

const {
    translateMock,
    getTranslatorMock,
    findAllForExportMock,
    createXlsxWorkbookMock,
    createCsvFileMock,
} = vi.hoisted(() => {
    const translateMock = vi.fn((keyword: string) => keyword);

    return {
        translateMock,
        getTranslatorMock: vi.fn(async () => translateMock),
        findAllForExportMock: vi.fn(),
        createXlsxWorkbookMock: vi.fn<(sheet: XlsxSheet) => Promise<Buffer>>(
            async () => Buffer.from("xlsx"),
        ),
        createCsvFileMock: vi.fn(() => Buffer.from("csv")),
    };
});

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization")
        >()),
        getTranslator: getTranslatorMock,
    }),
);

vi.mock("@/building-blocks/infrastructure/spreadsheet", () => ({
    createXlsxWorkbook: createXlsxWorkbookMock,
    createCsvFile: createCsvFileMock,
}));

vi.mock(
    "../../infrastructure/public-procedure-register-read-only-repository",
    () => ({
        publicProcedureRegisterReadOnlyRepository: {
            findAllForExport: findAllForExportMock,
        },
    }),
);

import {
    exportPublicProceduresRegisterToCsv,
    exportPublicProceduresRegisterToExcel,
} from "../../application/export-public-procedures-register/export-public-procedures-register";

const now = new Date("2026-10-14T10:30:00.000Z");
const registryStamp = "20261014133000";
const noticePublishedAt = new Date("2026-09-01T00:00:00.000Z");
const terminatedAt = new Date("2026-09-15T00:00:00.000Z");
const concessionPublicationNumber = "CON-2026-1";
const publicationNumber = "PUB-2026-1";
const concessionName = "Sunny Beach";
const concedentName = "Varna Municipality";
const exportParams = {};

function buildItem(
    overrides: Partial<PublicProcedureRegisterItem> = {},
): PublicProcedureRegisterItem {
    return {
        id: "procedure-1",
        publicationNumber,
        batchStatus: PublicProcedureBatchStatus.Open,
        batchProcedures: [],
        concessionName,
        isAboveEuropeanThreshold: true,
        status: PublicProcedureStatus.Completed,
        procedureType: PublicProcedureType.Open,
        concessionSubjectType: PublicConcessionSubjectType.Construction,
        isJointConcession: false,
        concedentName,
        concedentType: ConcedentType.Municipal,
        jointConcedentNames: [],
        noticePublishedAt,
        terminatedAt,
        concession: {
            id: "concession-1",
            publicationNumber: concessionPublicationNumber,
            status: ConcessionStatus.Open,
        },
        ...overrides,
    };
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    vi.clearAllMocks();
    findAllForExportMock.mockResolvedValue([buildItem()]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("exportPublicProceduresRegisterToExcel", () => {
    describe("success", () => {
        it("renders every linked value of the register item into a workbook named after the export", async () => {
            // Arrange
            const item = buildItem();
            findAllForExportMock.mockResolvedValue([item]);
            const expectedRow = [
                publicationNumber,
                formatDate(noticePublishedAt),
                concessionPublicationNumber,
                statusKeywords[ConcessionStatus.Open],
                str.procedures.myProcedures.euThreshold.above,
                concessionName,
                concessionKindKeywords[ConcessionKind.Municipal],
                publicProcedureStatusKeywords[PublicProcedureStatus.Completed],
                procedureTypeKeywords[PublicProcedureType.Open],
                concessionSubjectKeywords[
                    PublicConcessionSubjectType.Construction
                ],
                concedentName,
                null,
                formatDate(terminatedAt),
                null,
            ];

            // Act
            const result =
                await exportPublicProceduresRegisterToExcel(exportParams);

            // Assert
            expect(result.isTruncated).toBe(false);
            expect(result.fileName).toBe(
                `${str.procedures.publicRegister.export.fileName}-${registryStamp}.xlsx`,
            );
            expect(result.content).toEqual(Buffer.from("xlsx"));
            expect(findAllForExportMock).toHaveBeenCalledWith(
                expect.any(Object),
                publicProcedureExportRowLimit + 1,
            );
            expect(createXlsxWorkbookMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: str.procedures.publicRegister.export.sheetName,
                    rows: [expectedRow],
                }),
            );
        });

        it("leaves the optional cells empty for a register item without a concession, concedent type or subtype", async () => {
            // Arrange
            const item = buildItem({
                concession: null,
                isAboveEuropeanThreshold: false,
                concedentType: null,
                procedureType: null,
                concessionSubjectType: null,
                terminatedAt: null,
            });
            findAllForExportMock.mockResolvedValue([item]);
            const expectedRow = [
                publicationNumber,
                formatDate(noticePublishedAt),
                null,
                null,
                str.procedures.myProcedures.euThreshold.below,
                concessionName,
                null,
                publicProcedureStatusKeywords[PublicProcedureStatus.Completed],
                null,
                null,
                concedentName,
                null,
                null,
                null,
            ];

            // Act
            await exportPublicProceduresRegisterToExcel(exportParams);

            // Assert
            expect(createXlsxWorkbookMock).toHaveBeenCalledWith(
                expect.objectContaining({ rows: [expectedRow] }),
            );
        });

        it("writes the repeat's kind and its place among the registry file's public procedures", async () => {
            // Arrange
            const originalId = "procedure-original";
            const repeatId = "procedure-repeat";
            findAllForExportMock.mockResolvedValue([
                buildItem({
                    id: repeatId,
                    batchProcedures: [
                        {
                            id: originalId,
                            repeatOfProcedureId: null,
                            status: PublicProcedureStatus.Terminated,
                            noticePublishedAt,
                        },
                        {
                            id: repeatId,
                            repeatOfProcedureId: originalId,
                            status: PublicProcedureStatus.Completed,
                            noticePublishedAt,
                        },
                    ],
                }),
            ]);

            // Act
            await exportPublicProceduresRegisterToExcel(exportParams);

            // Assert
            const sheet: XlsxSheet | undefined =
                createXlsxWorkbookMock.mock.calls[0]?.[0];
            expect(sheet?.columns.at(-1)?.header).toBe(
                str.procedures.publicRegister.export.batchOrdinalColumn,
            );
            expect(sheet?.rows[0]?.at(-1)).toBe(
                `${str.procedures.batch.timeline.repeat} 2/2`,
            );
        });

        it("writes the no-data copy as the opening date of a migrated procedure without a notice", async () => {
            // Arrange
            findAllForExportMock.mockResolvedValue([
                buildItem({ noticePublishedAt: null }),
            ]);

            // Act
            await exportPublicProceduresRegisterToExcel(exportParams);

            // Assert
            const sheet: XlsxSheet | undefined =
                createXlsxWorkbookMock.mock.calls[0]?.[0];
            expect(sheet?.rows[0]?.[1]).toBe(str.common.migratedRecord.noData);
        });

        it("keeps the first publicly listed rows and writes a truncation notice above them when the result exceeds the row limit", async () => {
            // Arrange
            const overflowingRows = Array.from(
                { length: publicProcedureExportRowLimit + 1 },
                (_, index) => buildItem({ id: `procedure-${index}` }),
            );
            findAllForExportMock.mockResolvedValue(overflowingRows);

            // Act
            const result =
                await exportPublicProceduresRegisterToExcel(exportParams);

            // Assert
            expect(result.isTruncated).toBe(true);
            expect(translateMock).toHaveBeenCalledWith(
                str.procedures.publicRegister.export.truncatedNotice,
                { limit: publicProcedureExportRowLimit },
            );
            const workbook = createXlsxWorkbookMock.mock.calls[0]?.[0];
            expect(workbook?.rows).toHaveLength(
                publicProcedureExportRowLimit + 1,
            );
            expect(workbook?.rows[0]).toEqual([
                str.procedures.publicRegister.export.truncatedNotice,
            ]);
            expect(workbook?.rows[1]?.[0]).toBe(publicationNumber);
        });
    });
});

describe("exportPublicProceduresRegisterToCsv", () => {
    describe("success", () => {
        it("renders the register rows as a CSV file named after the export", async () => {
            // Arrange
            const csvContent = Buffer.from("csv");
            createCsvFileMock.mockReturnValue(csvContent);

            // Act
            const result =
                await exportPublicProceduresRegisterToCsv(exportParams);

            // Assert
            expect(result).toEqual({
                fileName: `${str.procedures.publicRegister.export.fileName}-${registryStamp}.csv`,
                content: csvContent,
                isTruncated: false,
            });
            expect(createCsvFileMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    rows: [
                        expect.arrayContaining([
                            publicationNumber,
                            concessionName,
                        ]),
                    ],
                }),
            );
        });
    });
});
