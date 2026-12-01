import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    documentFindManyMock,
    procedureComplaintFindManyMock,
    procedureDocumentFindManyMock,
    procedureFindFirstMock,
} = vi.hoisted(() => ({
    documentFindManyMock: vi.fn(),
    procedureComplaintFindManyMock: vi.fn(),
    procedureDocumentFindManyMock: vi.fn(),
    procedureFindFirstMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: () => ({
            document: { findMany: documentFindManyMock },
            procedureComplaint: { findMany: procedureComplaintFindManyMock },
            procedureDocument: { findMany: procedureDocumentFindManyMock },
            procedure: {
                findFirst: procedureFindFirstMock,
            },
        }),
    }),
);

import { publicProcedureDetailReadOnlyRepository } from "../../infrastructure/public-procedure-detail-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const entryId = "019ee082-1de6-7000-a92b-01af505a2bc2";
const complaintId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const snapshotConcedentName = "Кмет на община Тестова";
function buildProcedure() {
    return {
        id: procedureId,
        batch: null,
        concessionName: "Harbour concession",
        isAboveEuropeanThreshold: false,
        status: "OPEN",
        procedureType: null,
        concessionSubjectType: null,
        subjectShortDescription: null,
        estimatedValueEur: null,
        maxDurationMonths: null,
        submissionDeadline: null,
        concedentName: snapshotConcedentName,
        organization: { concedent: null },
        jointConcedents: [],
        concession: null,
        openingDecision: null,
        concessionaireSelectionDecisions: [],
        terminationDecision: null,
        repeatOf: null,
        amendmentDecisions: [],
        publications: [],
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publicProcedureDetailReadOnlyRepository.findDetailById", () => {
    describe("success", () => {
        it("returns no detail when the procedure is not publicly visible", async () => {
            // Arrange
            procedureFindFirstMock.mockResolvedValue(null);

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("leaves the batch, concedent profile and publication details empty for a procedure without them while keeping the stated concedent name", async () => {
            // Arrange
            procedureFindFirstMock.mockResolvedValue(buildProcedure());

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    procedureId,
                );

            // Assert
            expect(detail).toMatchObject({
                id: procedureId,
                publicationNumber: null,
                batchStatus: null,
                batchClosingDocument: null,
                concedentName: snapshotConcedentName,
                concedentType: null,
                jointConcedentNames: [],
                isJointConcession: false,
                concession: null,
                signedDecisions: [],
                publications: [],
                noticePublishedAt: null,
            });
        });
    });
});

describe("publicProcedureDetailReadOnlyRepository.findPublicDocumentsById", () => {
    describe("success", () => {
        it("drops a document whose versions are all private and names a version whose file is gone with an empty name", async () => {
            // Arrange
            const versionPublishedAt = new Date("2026-06-21T00:00:00.000Z");
            procedureDocumentFindManyMock.mockResolvedValue([
                {
                    id: "019ee082-1de6-7000-a92b-01af505a2bc9",
                    type: "OTHER",
                    description: "Private only",
                    entries: [],
                },
                {
                    id: documentId,
                    type: "OTHER",
                    description: "Public plan",
                    entries: [
                        {
                            id: entryId,
                            documentId: "019ee082-1de6-7000-a92b-01af505a2bca",
                            activeUntil: null,
                            createdAt: versionPublishedAt,
                        },
                    ],
                },
            ]);
            documentFindManyMock.mockResolvedValue([]);

            // Act
            const documents =
                await publicProcedureDetailReadOnlyRepository.findPublicDocumentsById(
                    procedureId,
                );

            // Assert
            expect(documents).toEqual([
                {
                    id: documentId,
                    type: "OTHER",
                    description: "Public plan",
                    versions: [
                        {
                            entryId,
                            documentName: "",
                            isCurrent: true,
                            publishedAt: versionPublishedAt,
                        },
                    ],
                },
            ]);
        });
    });
});

describe("publicProcedureDetailReadOnlyRepository.findPublicComplaintsById", () => {
    describe("success", () => {
        it("names a complaint whose file is gone with an empty name", async () => {
            // Arrange
            procedureComplaintFindManyMock.mockResolvedValue([
                {
                    id: complaintId,
                    complaintDocumentId: documentId,
                    decisions: [],
                },
            ]);
            documentFindManyMock.mockResolvedValue([]);

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([
                { id: complaintId, documentName: "", decisions: [] },
            ]);
        });

        it("gives a complaint without a stored document an empty name and skips the name lookup", async () => {
            // Arrange
            procedureComplaintFindManyMock.mockResolvedValue([
                { id: complaintId, complaintDocumentId: null, decisions: [] },
            ]);

            // Act
            const complaints =
                await publicProcedureDetailReadOnlyRepository.findPublicComplaintsById(
                    procedureId,
                );

            // Assert
            expect(complaints).toEqual([
                { id: complaintId, documentName: "", decisions: [] },
            ]);
            expect(documentFindManyMock).not.toHaveBeenCalled();
        });
    });
});
