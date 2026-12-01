import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { success } from "@/building-blocks/domain/result";
import { authorizationPermissions } from "@/building-blocks/infrastructure/authorization";

const {
    requirePermissionsMock,
    getConcessionMock,
    findDocumentMock,
    findExecutionInfoMock,
    findPublicationMock,
} = vi.hoisted(() => ({
    requirePermissionsMock: vi.fn(),
    getConcessionMock: vi.fn(),
    findDocumentMock: vi.fn(),
    findExecutionInfoMock: vi.fn(),
    findPublicationMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    notFound: () => {
        throw new Error("NEXT_NOT_FOUND");
    },
}));

vi.mock("@/building-blocks/infrastructure/authorization", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/authorization")
    >()),
    authorizationService: { requirePermissions: requirePermissionsMock },
}));

vi.mock(
    "../../features/concession/application/get-concession/get-concession",
    () => ({ getConcession: getConcessionMock }),
);

vi.mock(
    "../../features/concession-documents/infrastructure/concession-document-repository",
    () => ({
        concessionDocumentRepository: { findById: findDocumentMock },
    }),
);

vi.mock(
    "../../features/concession-execution-info/infrastructure/concession-execution-info-repository",
    () => ({
        concessionExecutionInfoRepository: { findById: findExecutionInfoMock },
    }),
);

vi.mock(
    "../../features/concession-publication/infrastructure/concession-publication-repository",
    () => ({
        concessionPublicationRepository: { findById: findPublicationMock },
    }),
);

const { concessionAuthorizationService } = await import(
    "../../concession-authorization-service"
);

const concedentOrganizationId = createUuid();
const concessionId = createUuid();
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined);
    getConcessionMock.mockResolvedValue(concession);
});

describe("concessionAuthorizationService", () => {
    describe("success", () => {
        it("authorizes a concession document against the concession that owns it", async () => {
            // Arrange
            const concessionDocument = { id: createUuid(), concessionId };
            findDocumentMock.mockResolvedValue(concessionDocument);

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionDocument(
                    concessionDocument.id,
                );

            // Assert
            expect(result).toEqual(success({ concessionDocument, concession }));
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                permissions: {
                    concessions: [authorizationPermissions.concessions.manage],
                },
                organizationId: concedentOrganizationId,
            });
        });

        it("authorizes an execution info against the concession it belongs to", async () => {
            // Arrange
            const executionInfo = { id: createUuid(), concessionId };
            findExecutionInfoMock.mockResolvedValue(executionInfo);

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId: executionInfo.id, concessionId },
                );

            // Assert
            expect(result).toEqual(success({ executionInfo, concession }));
        });

        it("authorizes a publication against the concession it belongs to", async () => {
            // Arrange
            const concessionPublication = { id: createUuid(), concessionId };
            findPublicationMock.mockResolvedValue(concessionPublication);

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionPublication(
                    concessionPublication.id,
                );

            // Assert
            expect(result).toEqual(
                success({ concessionPublication, concession }),
            );
        });
    });

    describe("failure", () => {
        it("reports not found when the concession document does not exist", async () => {
            // Arrange
            findDocumentMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionDocument(
                    createUuid(),
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("reports not found when the document's concession no longer exists", async () => {
            // Arrange
            findDocumentMock.mockResolvedValue({
                id: createUuid(),
                concessionId,
            });
            getConcessionMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionDocument(
                    createUuid(),
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("reports not found when the execution info does not exist", async () => {
            // Arrange
            findExecutionInfoMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId: createUuid() },
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
        });

        it("reports not found when the execution info belongs to another concession", async () => {
            // Arrange
            findExecutionInfoMock.mockResolvedValue({
                id: createUuid(),
                concessionId: createUuid(),
            });

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId: createUuid(), concessionId },
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("reports not found when the execution info's concession no longer exists", async () => {
            // Arrange
            findExecutionInfoMock.mockResolvedValue({
                id: createUuid(),
                concessionId,
            });
            getConcessionMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId: createUuid() },
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
        });

        it("reports not found when the publication does not exist", async () => {
            // Arrange
            findPublicationMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionPublication(
                    createUuid(),
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
        });

        it("reports not found when the publication's concession no longer exists", async () => {
            // Arrange
            findPublicationMock.mockResolvedValue({
                id: createUuid(),
                concessionId,
            });
            getConcessionMock.mockResolvedValue(null);

            // Act
            const authorize = () =>
                concessionAuthorizationService.canManageConcessionPublication(
                    createUuid(),
                );

            // Assert
            await expect(authorize()).rejects.toThrow("NEXT_NOT_FOUND");
        });
    });
});
