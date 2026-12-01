import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    getConcessionAmendmentViewMock,
    getConcessionMock,
    validateConcessionTerminationDocumentsMock,
} = vi.hoisted(() => ({
    getConcessionAmendmentViewMock: vi.fn(),
    getConcessionMock: vi.fn(),
    validateConcessionTerminationDocumentsMock: vi.fn(),
}));

vi.mock("../../../concession", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../concession")>()),
    getConcession: getConcessionMock,
    getConcessionAmendmentView: getConcessionAmendmentViewMock,
}));

vi.mock("../../../concession-documents", () => ({
    validateConcessionTerminationDocuments:
        validateConcessionTerminationDocumentsMock,
}));

import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { resolveConcessionManagementView } from "../../application/get-concession-management-view/concession-management-rules";
import { getConcessionManagementView } from "../../application/get-concession-management-view/get-concession-management-view";

const concessionId = "01970000-0000-7000-8000-000000000081";
const concedentOrganizationId = "01970000-0000-7000-8000-000000000082";
const originalConcessionId = "01970000-0000-7000-8000-000000000083";

const openConcession = {
    id: concessionId,
    concedentOrganizationId,
    status: ConcessionStatus.Open,
    isAmendment: false,
    isAwaitingEnrichment: false,
    terminatedOn: null,
};

beforeEach(() => {
    vi.clearAllMocks();
    getConcessionMock.mockResolvedValue(openConcession);
    getConcessionAmendmentViewMock.mockResolvedValue({
        kind: "original",
        existingAmendmentId: null,
        existingAmendmentIsPendingPublication: false,
    });
    validateConcessionTerminationDocumentsMock.mockResolvedValue({
        isSuccess: true,
    });
});

describe("getConcessionManagementView", () => {
    describe("success", () => {
        it("treats a concession whose amendment view is an amendment as having no amendment in progress", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue({
                ...openConcession,
                isAmendment: true,
            });
            getConcessionAmendmentViewMock.mockResolvedValue({
                kind: "amendment",
                amendmentId: concessionId,
                originalConcessionId,
            });

            // Act
            const view = await getConcessionManagementView(concessionId);

            // Assert
            expect(view).toEqual({
                concessionId,
                concedentOrganizationId,
                ...resolveConcessionManagementView({
                    status: ConcessionStatus.Open,
                    isAmendment: true,
                    isAwaitingEnrichment: false,
                    terminatedOn: null,
                    amendment: {
                        existingAmendmentId: null,
                        existingAmendmentIsPendingPublication: false,
                    },
                    hasTerminationDocument: true,
                }),
            });
        });
    });
});
