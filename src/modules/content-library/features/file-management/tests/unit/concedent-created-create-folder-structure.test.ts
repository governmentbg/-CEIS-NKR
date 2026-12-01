import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";

const {
    getConcedentOrganizationNameAndTypeMock,
    findSystemRootFolderByNameMock,
    createFolderMock,
    createRootFoldersMock,
} = vi.hoisted(() => ({
    getConcedentOrganizationNameAndTypeMock: vi.fn(),
    findSystemRootFolderByNameMock: vi.fn(),
    createFolderMock: vi.fn(),
    createRootFoldersMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/modules/core/contract")>()),
    getConcedentOrganizationNameAndType:
        getConcedentOrganizationNameAndTypeMock,
}));

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        findSystemRootFolderByName: findSystemRootFolderByNameMock,
        create: createFolderMock,
    },
}));

vi.mock("../../infrastructure/concedent-root-folders-repository", () => ({
    concedentRootFoldersRepository: {
        create: createRootFoldersMock,
    },
}));

import { ConcedentCreatedCreateFolderStructure } from "../../application/domain-event-handlers/concedent-created-create-folder-structure";
import {
    AnnualReportsFolderName,
    MunicipalActionPlansFolderName,
    MunicipalConcessionsRootFolderName,
    StateConcessionsRootFolderName,
} from "../../domain/concedent-folder-structure-names";

const organizationId = createUuid();
const rootFolderId = createUuid();

type HandleInput = Parameters<
    typeof ConcedentCreatedCreateFolderStructure.handle
>[0];

function buildEvent(): HandleInput {
    return { payload: { organizationId } } as unknown as HandleInput;
}

function createdFolderNames(): string[] {
    return createFolderMock.mock.calls.map(
        ([folder]) => (folder as { name: string }).name,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    findSystemRootFolderByNameMock.mockResolvedValue({ id: rootFolderId });
});

describe("ConcedentCreatedCreateFolderStructure", () => {
    describe("success", () => {
        it("creates the organization folder with its annual reports and action plans folders for a municipal concedent", async () => {
            // Arrange
            const organizationName = "Varna Municipality";
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
                organizationName,
                concedentType: ConcedentType.Municipal,
            });

            // Act
            await ConcedentCreatedCreateFolderStructure.handle(buildEvent());

            // Assert
            expect(findSystemRootFolderByNameMock).toHaveBeenCalledWith(
                MunicipalConcessionsRootFolderName,
            );
            expect(createdFolderNames()).toEqual([
                organizationName,
                AnnualReportsFolderName,
                MunicipalActionPlansFolderName,
            ]);
            expect(createRootFoldersMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    concedentOrganizationId: organizationId,
                }),
            );
        });

        it("creates only the organization folder and its annual reports folder for a state concedent", async () => {
            // Arrange
            const organizationName = "Ministry of Energy";
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
                organizationName,
                concedentType: ConcedentType.State,
            });

            // Act
            await ConcedentCreatedCreateFolderStructure.handle(buildEvent());

            // Assert
            expect(findSystemRootFolderByNameMock).toHaveBeenCalledWith(
                StateConcessionsRootFolderName,
            );
            expect(createdFolderNames()).toEqual([
                organizationName,
                AnnualReportsFolderName,
            ]);
        });
    });

    describe("failure", () => {
        it("throws without creating folders when the concedent does not exist", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue(null);

            // Act
            const handling = ConcedentCreatedCreateFolderStructure.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `No concedent found for organization ${organizationId}; cannot create folder structure.`,
            );
            expect(createFolderMock).not.toHaveBeenCalled();
        });

        it("throws without creating folders when the seeded root folder is missing", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
                organizationName: "Ministry of Energy",
                concedentType: ConcedentType.State,
            });
            findSystemRootFolderByNameMock.mockResolvedValue(null);

            // Act
            const handling = ConcedentCreatedCreateFolderStructure.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `Root folder "${StateConcessionsRootFolderName}" was not found`,
            );
            expect(createFolderMock).not.toHaveBeenCalled();
        });

        it("throws when the organization folder cannot be built from the concedent's name", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
                organizationName: "",
                concedentType: ConcedentType.State,
            });

            // Act
            const handling = ConcedentCreatedCreateFolderStructure.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `Failed to build organization folder for ${organizationId}`,
            );
            expect(createFolderMock).not.toHaveBeenCalled();
        });
    });
});
