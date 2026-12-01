import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(),
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(),
    }),
);
vi.mock("../../infrastructure/system-page-repository", () => ({
    systemPageRepository: {
        findByType: vi.fn(),
        save: vi.fn(),
    },
}));

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateSystemPageUseCase } from "../../application/update-system-page/update-system-page";
import {
    SystemPage,
    SystemPageHtmlContentMaxLength,
} from "../../domain/system-page";
import { SystemPageType } from "../../domain/system-page-type";
import { systemPageRepository } from "../../infrastructure/system-page-repository";

const prepareLogMock = vi.mocked(prepareCurrentUserOperationLog);
const executeInTransactionMock = vi.mocked(executeInTransaction);
const findByTypeMock = vi.mocked(systemPageRepository.findByType);
const saveMock = vi.mocked(systemPageRepository.save);

const type = SystemPageType.PrivacyPolicy;
const htmlContent = "<p>Revised policy</p>";
const oversizedHtmlContent = "x".repeat(SystemPageHtmlContentMaxLength + 1);
const writeLogMock = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    writeLogMock.mockResolvedValue(undefined);
    prepareLogMock.mockResolvedValue(writeLogMock);
    executeInTransactionMock.mockImplementation(async (work) => work());
    findByTypeMock.mockResolvedValue(null);
    saveMock.mockResolvedValue(undefined);
});

function existingSystemPage(): SystemPage {
    return new SystemPage({
        id: "5f2c1a0e-7b7d-7c3e-9a55-1d2e3f4a5b6c",
        type,
        htmlContent: "<p>Old policy</p>",
    });
}

describe("updateSystemPageUseCase", () => {
    describe("success", () => {
        it("creates and saves the page when no row exists for its type", async () => {
            // Arrange
            const input = { type, htmlContent: `  ${htmlContent}  ` };

            // Act
            const result = await updateSystemPageUseCase(input);

            // Assert
            expectSuccessResult(result);
            expect(saveMock).toHaveBeenCalledOnce();
            const [savedPage] = saveMock.mock.calls[0];
            expect(savedPage.type).toBe(type);
            expect(savedPage.htmlContent).toBe(htmlContent);
        });

        it("replaces the content of the existing page and saves that same page", async () => {
            // Arrange
            const existing = existingSystemPage();
            findByTypeMock.mockResolvedValue(existing);

            // Act
            const result = await updateSystemPageUseCase({ type, htmlContent });

            // Assert
            expectSuccessResult(result);
            expect(saveMock).toHaveBeenCalledWith(existing);
            expect(existing.htmlContent).toBe(htmlContent);
        });

        it("writes the operation log with the page type inside the save transaction", async () => {
            // Arrange
            const callOrder: string[] = [];
            executeInTransactionMock.mockImplementation(async (work) => {
                callOrder.push("transaction:start");
                await work();
                callOrder.push("transaction:end");
            });
            saveMock.mockImplementation(async () => {
                callOrder.push("save");
            });
            writeLogMock.mockImplementation(async () => {
                callOrder.push("log");
            });

            // Act
            await updateSystemPageUseCase({ type, htmlContent });

            // Assert
            expect(prepareLogMock).toHaveBeenCalledWith({
                moduleType: applicationLogModuleType.systemPage,
                operationType: applicationLogOperationType.updateSystemPage,
            });
            expect(writeLogMock).toHaveBeenCalledWith({
                systemPageType: type,
            });
            expect(callOrder).toEqual([
                "transaction:start",
                "save",
                "log",
                "transaction:end",
            ]);
        });
    });

    describe("failure", () => {
        it("returns the validation failure and saves nothing when new content is too long", async () => {
            // Act
            const result = await updateSystemPageUseCase({
                type,
                htmlContent: oversizedHtmlContent,
            });

            // Assert
            expectFailureResult(result);
            expect(saveMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("returns the validation failure and leaves the existing page unchanged when content is too long", async () => {
            // Arrange
            const existing = existingSystemPage();
            findByTypeMock.mockResolvedValue(existing);

            // Act
            const result = await updateSystemPageUseCase({
                type,
                htmlContent: oversizedHtmlContent,
            });

            // Assert
            expectFailureResult(result);
            expect(existing.htmlContent).toBe("<p>Old policy</p>");
            expect(saveMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
