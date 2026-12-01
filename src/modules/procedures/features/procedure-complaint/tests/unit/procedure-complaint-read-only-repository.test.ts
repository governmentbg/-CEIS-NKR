import { beforeEach, describe, expect, it, vi } from "vitest";

const { documentFindManyMock, procedureComplaintFindFirstMock } = vi.hoisted(
    () => ({
        documentFindManyMock: vi.fn(),
        procedureComplaintFindFirstMock: vi.fn(),
    }),
);

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        document: { findMany: documentFindManyMock },
        procedureComplaint: { findFirst: procedureComplaintFindFirstMock },
    }),
}));

import { procedureComplaintReadOnlyRepository } from "../../infrastructure/procedure-complaint-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const complaintDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const additionalDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc4";
const decisionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc5";
const rulingDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc6";
const decisionId = "019ee082-1de6-7000-a92b-01af505a2bd1";
const rulingId = "019ee082-1de6-7000-a92b-01af505a2bd2";
const decisionDate = new Date("2026-06-24T00:00:00.000Z");

const decisionRow = {
    id: decisionId,
    type: "DECISION",
    reviewBody: "SAC",
    decisionNumber: "4567",
    decisionDate,
    documentId: decisionDocumentId,
};

const rulingRow = {
    id: rulingId,
    type: "RULING",
    reviewBody: "SAC",
    decisionNumber: "4568",
    decisionDate,
    documentId: rulingDocumentId,
};

const input = { procedureId, procedureComplaintId };

function buildRow(
    overrides: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        id: procedureComplaintId,
        status: "PUBLISHED",
        complainantType: "NATURAL_PERSON",
        reviewBody: "CPC",
        complaintSubject: ["OPENING_DECISION"],
        complaintDocumentId,
        additionalDocuments: [{ documentId: additionalDocumentId }],
        decisions: [],
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("procedureComplaintReadOnlyRepository.findDetailView", () => {
    describe("success", () => {
        it("returns the complaint with its documents resolved by name", async () => {
            // Arrange
            procedureComplaintFindFirstMock.mockResolvedValue(
                buildRow({ decisions: [decisionRow, rulingRow] }),
            );
            documentFindManyMock.mockResolvedValue([
                { id: complaintDocumentId, name: "complaint.pdf" },
                { id: decisionDocumentId, name: "decision.pdf" },
                { id: rulingDocumentId, name: "ruling.pdf" },
                { id: additionalDocumentId, name: "annex.pdf" },
            ]);

            // Act
            const view =
                await procedureComplaintReadOnlyRepository.findDetailView(
                    input,
                );

            // Assert
            expect(procedureComplaintFindFirstMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: procedureComplaintId, procedureId },
                }),
            );
            expect(documentFindManyMock).toHaveBeenCalledWith({
                where: {
                    id: {
                        in: [
                            complaintDocumentId,
                            additionalDocumentId,
                            decisionDocumentId,
                            rulingDocumentId,
                        ],
                    },
                },
                select: { id: true, name: true },
            });
            expect(view).toMatchObject({
                id: procedureComplaintId,
                status: "PUBLISHED",
                complainantType: "NATURAL_PERSON",
                reviewBody: "CPC",
                complaintSubject: ["OPENING_DECISION"],
                complaintDocument: {
                    documentId: complaintDocumentId,
                    documentName: "complaint.pdf",
                },
                additionalDocuments: [
                    {
                        documentId: additionalDocumentId,
                        documentName: "annex.pdf",
                    },
                ],
                decisions: [
                    {
                        id: decisionId,
                        type: "DECISION",
                        reviewBody: "SAC",
                        decisionNumber: "4567",
                        decisionDate,
                        document: {
                            documentId: decisionDocumentId,
                            documentName: "decision.pdf",
                        },
                    },
                    {
                        id: rulingId,
                        type: "RULING",
                        reviewBody: "SAC",
                        decisionNumber: "4568",
                        decisionDate,
                        document: {
                            documentId: rulingDocumentId,
                            documentName: "ruling.pdf",
                        },
                    },
                ],
            });
        });

        it("keeps an empty name for a document the registry no longer holds", async () => {
            // Arrange
            procedureComplaintFindFirstMock.mockResolvedValue(buildRow());
            documentFindManyMock.mockResolvedValue([]);

            // Act
            const view =
                await procedureComplaintReadOnlyRepository.findDetailView(
                    input,
                );

            // Assert
            expect(view?.complaintDocument).toEqual({
                documentId: complaintDocumentId,
                documentName: "",
            });
            expect(view?.additionalDocuments).toEqual([
                { documentId: additionalDocumentId, documentName: "" },
            ]);
        });

        it("skips the document lookup and reports no documents when the complaint holds none", async () => {
            // Arrange
            procedureComplaintFindFirstMock.mockResolvedValue(
                buildRow({
                    complaintDocumentId: null,
                    additionalDocuments: [],
                }),
            );

            // Act
            const view =
                await procedureComplaintReadOnlyRepository.findDetailView(
                    input,
                );

            // Assert
            expect(documentFindManyMock).not.toHaveBeenCalled();
            expect(view).toMatchObject({
                complaintDocument: null,
                additionalDocuments: [],
                decisions: [],
            });
        });

        it("returns null when no complaint of the procedure matches the id", async () => {
            // Arrange
            procedureComplaintFindFirstMock.mockResolvedValue(null);

            // Act
            const view =
                await procedureComplaintReadOnlyRepository.findDetailView(
                    input,
                );

            // Assert
            expect(view).toBeNull();
            expect(documentFindManyMock).not.toHaveBeenCalled();
        });
    });
});
