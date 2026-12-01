import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationService: {
        requirePermissions: vi.fn(),
    },
    authorizationPermissions: { procedures: { manage: "manage" } },
}));
vi.mock(
    "../../features/procedure/application/get-procedure/get-procedure",
    () => ({
        getProcedure: vi.fn(),
    }),
);
vi.mock(
    "../../features/procedure-publication/application/get-procedure-publication-procedure-id/get-procedure-publication-procedure-id",
    () => ({ getProcedurePublicationProcedureId: vi.fn() }),
);
vi.mock(
    "../../features/concessionaire-selection-decision/infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: { findById: vi.fn() },
    }),
);
vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import type { ConcessionaireSelectionDecision } from "../../features/concessionaire-selection-decision/domain/concessionaire-selection-decision";
import { concessionaireSelectionDecisionRepository } from "../../features/concessionaire-selection-decision/infrastructure/concessionaire-selection-decision-repository";
import type { OpeningDecision } from "../../features/opening-decision/domain/opening-decision";
import { getProcedure } from "../../features/procedure/application/get-procedure/get-procedure";
import type { Procedure } from "../../features/procedure/domain/procedure";
import { procedureBatchRepository } from "../../features/procedure/infrastructure/procedure-batch-repository";
import { procedureComplaintRepository } from "../../features/procedure-complaint/infrastructure/procedure-complaint-repository";
import { procedureDocumentRepository } from "../../features/procedure-documents/infrastructure/procedure-document-repository";
import { getProcedurePublicationProcedureId } from "../../features/procedure-publication/application/get-procedure-publication-procedure-id/get-procedure-publication-procedure-id";
import type { ProcedurePublication } from "../../features/procedure-publication/domain/procedure-publication";
import { procedureAuthorizationService } from "../../procedure-authorization-service";

const requirePermissions = vi.mocked(authorizationService.requirePermissions);
const getProcedureMock = vi.mocked(getProcedure);
const getProcedurePublicationProcedureIdMock = vi.mocked(
    getProcedurePublicationProcedureId,
);
const findSelectionDecisionByIdMock = vi.mocked(
    concessionaireSelectionDecisionRepository.findById,
);

vi.mock(
    "../../features/procedure/infrastructure/procedure-batch-repository",
    () => ({ procedureBatchRepository: { findById: vi.fn() } }),
);
vi.mock(
    "../../features/procedure-documents/infrastructure/procedure-document-repository",
    () => ({ procedureDocumentRepository: { findById: vi.fn() } }),
);
vi.mock(
    "../../features/procedure-complaint/infrastructure/procedure-complaint-repository",
    () => ({ procedureComplaintRepository: { findById: vi.fn() } }),
);

const manageProcedures = { procedures: ["manage"] };

function fakeProcedure(concedentOrganizationId: string): Procedure {
    return { concedentOrganizationId } as Procedure;
}

function fakeProcedurePublication(procedureId: string): ProcedurePublication {
    return { procedureId } as ProcedurePublication;
}

function fakeOpeningDecision(procedureId: string): OpeningDecision {
    return { procedureId } as OpeningDecision;
}

function fakeConcessionaireSelectionDecision(
    procedureId: string,
): ConcessionaireSelectionDecision {
    return { procedureId } as ConcessionaireSelectionDecision;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("procedureAuthorizationService.canManageProcedure", () => {
    describe("success", () => {
        it("uses the entity's organization without loading the procedure", async () => {
            // Arrange
            const organizationId = "org-entity";

            // Act
            await procedureAuthorizationService.canManageProcedure(
                fakeProcedure(organizationId),
            );

            // Assert
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });

        it("loads the procedure by id and authorizes on its organization", async () => {
            // Arrange
            const procedureId = "procedure-id";
            const organizationId = "org-by-id";
            getProcedureMock.mockResolvedValue(fakeProcedure(organizationId));

            // Act
            await procedureAuthorizationService.canManageProcedure(procedureId);

            // Assert
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });
    });

    describe("failure", () => {
        it("throws notFound when the id resolves to no procedure", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageProcedure("missing-id"),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageProcedurePublication", () => {
    describe("success", () => {
        it("authorizes on the procedure referenced by the publication entity", async () => {
            // Arrange
            const procedureId = "procedure-of-publication";
            const organizationId = "org-of-publication";
            getProcedureMock.mockResolvedValue(fakeProcedure(organizationId));

            // Act
            await procedureAuthorizationService.canManageProcedurePublication(
                fakeProcedurePublication(procedureId),
            );

            // Assert
            expect(
                getProcedurePublicationProcedureIdMock,
            ).not.toHaveBeenCalled();
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });

        it("resolves the publication id to its procedure and authorizes", async () => {
            // Arrange
            const procedurePublicationId = "publication-id";
            const procedureId = "resolved-procedure-id";
            const organizationId = "org-resolved";
            getProcedurePublicationProcedureIdMock.mockResolvedValue(
                procedureId,
            );
            getProcedureMock.mockResolvedValue(fakeProcedure(organizationId));

            // Act
            await procedureAuthorizationService.canManageProcedurePublication(
                procedurePublicationId,
            );

            // Assert
            expect(getProcedurePublicationProcedureIdMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });
    });

    describe("failure", () => {
        it("throws notFound when the publication id resolves to no procedure", async () => {
            // Arrange
            getProcedurePublicationProcedureIdMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageProcedurePublication(
                    "missing-publication-id",
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageOpeningDecision", () => {
    describe("success", () => {
        it("authorizes on the organization of the opening decision's procedure", async () => {
            // Arrange
            const procedureId = "procedure-of-opening-decision";
            const organizationId = "org-of-opening-decision";
            getProcedureMock.mockResolvedValue(fakeProcedure(organizationId));

            // Act
            await procedureAuthorizationService.canManageOpeningDecision(
                fakeOpeningDecision(procedureId),
            );

            // Assert
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });
    });

    describe("failure", () => {
        it("throws notFound when the opening decision's procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageOpeningDecision(
                    fakeOpeningDecision("missing-procedure-id"),
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageProcedureBatch", () => {
    describe("failure", () => {
        it("throws notFound when the batch does not exist", async () => {
            // Arrange
            vi.mocked(procedureBatchRepository.findById).mockResolvedValue(
                null,
            );

            // Act
            const authorization =
                procedureAuthorizationService.canManageProcedureBatch(
                    "missing-batch",
                );

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageProcedureDocument", () => {
    describe("failure", () => {
        it("throws notFound when the document does not exist", async () => {
            // Arrange
            vi.mocked(procedureDocumentRepository.findById).mockResolvedValue(
                null,
            );

            // Act
            const authorization =
                procedureAuthorizationService.canManageProcedureDocument(
                    "missing-document",
                );

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });

        it("throws notFound when the document's procedure does not exist", async () => {
            // Arrange
            vi.mocked(procedureDocumentRepository.findById).mockResolvedValue({
                id: "document-id",
                procedureId: "missing-procedure-id",
            } as never);
            getProcedureMock.mockResolvedValue(null);

            // Act
            const authorization =
                procedureAuthorizationService.canManageProcedureDocument(
                    "document-id",
                );

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageAmendmentDecision", () => {
    describe("failure", () => {
        it("throws notFound when the amendment decision's procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const authorization =
                procedureAuthorizationService.canManageAmendmentDecision({
                    procedureId: "missing-procedure-id",
                } as never);

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageTerminationDecision", () => {
    describe("failure", () => {
        it("throws notFound when the termination decision's procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const authorization =
                procedureAuthorizationService.canManageTerminationDecision({
                    procedureId: "missing-procedure-id",
                } as never);

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageComplaint", () => {
    describe("failure", () => {
        it("throws notFound when the complaint does not exist", async () => {
            // Arrange
            vi.mocked(procedureComplaintRepository.findById).mockResolvedValue(
                null,
            );

            // Act
            const authorization =
                procedureAuthorizationService.canManageComplaint(
                    "missing-complaint",
                );

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });

        it("throws notFound when the complaint's procedure does not exist", async () => {
            // Arrange
            vi.mocked(procedureComplaintRepository.findById).mockResolvedValue({
                id: "complaint-id",
                procedureId: "missing-procedure-id",
            } as never);
            getProcedureMock.mockResolvedValue(null);

            // Act
            const authorization =
                procedureAuthorizationService.canManageComplaint(
                    "complaint-id",
                );

            // Assert
            await expect(authorization).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});

describe("procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision", () => {
    const concessionaireSelectionDecisionId = "selection-decision-1";
    const procedureId = "procedure-of-selection-decision";

    describe("success", () => {
        it("authorizes on the organization of the decision's own procedure", async () => {
            // Arrange
            const organizationId = "org-of-selection-decision";
            findSelectionDecisionByIdMock.mockResolvedValue(
                fakeConcessionaireSelectionDecision(procedureId),
            );
            getProcedureMock.mockResolvedValue(fakeProcedure(organizationId));

            // Act
            await procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision(
                { concessionaireSelectionDecisionId, procedureId },
            );

            // Assert
            expect(findSelectionDecisionByIdMock).toHaveBeenCalledWith(
                concessionaireSelectionDecisionId,
            );
            expect(getProcedureMock).toHaveBeenCalledWith(procedureId);
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageProcedures,
                organizationId,
            });
        });
    });

    describe("failure", () => {
        it("throws notFound for a decision belonging to another procedure, without authorizing", async () => {
            // Arrange
            const otherProcedureId = "procedure-the-caller-may-manage";
            findSelectionDecisionByIdMock.mockResolvedValue(
                fakeConcessionaireSelectionDecision(procedureId),
            );

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision(
                    {
                        concessionaireSelectionDecisionId,
                        procedureId: otherProcedureId,
                    },
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(requirePermissions).not.toHaveBeenCalled();
        });

        it("throws notFound when no decision answers to the id", async () => {
            // Arrange
            findSelectionDecisionByIdMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision(
                    { concessionaireSelectionDecisionId, procedureId },
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });

        it("throws notFound when the decision's procedure does not exist", async () => {
            // Arrange
            findSelectionDecisionByIdMock.mockResolvedValue(
                fakeConcessionaireSelectionDecision(procedureId),
            );
            getProcedureMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision(
                    { concessionaireSelectionDecisionId, procedureId },
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });
    });
});
