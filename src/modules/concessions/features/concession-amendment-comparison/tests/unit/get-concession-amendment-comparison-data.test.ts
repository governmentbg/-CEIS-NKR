import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    getConcessionAmendmentViewMock,
    getConcessionBasicDataMock,
    getConcessionDetailMock,
    getConcessionDocumentsForAmendmentComparisonMock,
} = vi.hoisted(() => ({
    getConcessionAmendmentViewMock: vi.fn(),
    getConcessionBasicDataMock: vi.fn(),
    getConcessionDetailMock: vi.fn(),
    getConcessionDocumentsForAmendmentComparisonMock: vi.fn(),
}));

vi.mock("../../../concession", () => ({
    getConcessionAmendmentView: getConcessionAmendmentViewMock,
    getConcessionBasicData: getConcessionBasicDataMock,
    getConcessionDetail: getConcessionDetailMock,
}));

vi.mock("../../../concession-documents", () => ({
    getConcessionDocumentsForAmendmentComparison:
        getConcessionDocumentsForAmendmentComparisonMock,
}));

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { getConcessionAmendmentComparisonData } from "../../application/get-concession-amendment-comparison-data/get-concession-amendment-comparison-data";

const amendmentId = "01970000-0000-7000-8000-000000000051";
const originalConcessionId = "01970000-0000-7000-8000-000000000052";
const concedentOrganizationId = "01970000-0000-7000-8000-000000000053";
const originalConcessionName = "Harbour concession";
const publicationNumber = "2026-PN-100";
const concedentName = "Acme Municipality";
const amendedConcedentName = "Acme City";

const originalBasicData = {
    concedentOrganizationId,
    concedentName,
    name: "original basic",
};
const amendmentBasicData = {
    concedentOrganizationId,
    concedentName: amendedConcedentName,
    name: "amendment basic",
};
const originalDetail = {
    concessionName: originalConcessionName,
    publicationNumber,
};
const originalDocuments = [{ id: "doc-original" }];
const amendmentDocuments = [{ id: "doc-amendment" }];

const amendmentView = {
    kind: "amendment",
    amendmentId,
    originalConcessionId,
};

function givenBasicData(
    original: unknown = originalBasicData,
    amendment: unknown = amendmentBasicData,
): void {
    getConcessionBasicDataMock.mockImplementation((concessionId: string) =>
        Promise.resolve(
            concessionId === originalConcessionId ? original : amendment,
        ),
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    getConcessionAmendmentViewMock.mockResolvedValue(amendmentView);
    givenBasicData();
    getConcessionDetailMock.mockResolvedValue(originalDetail);
    getConcessionDocumentsForAmendmentComparisonMock.mockImplementation(
        (concessionId: string) =>
            Promise.resolve(
                concessionId === originalConcessionId
                    ? originalDocuments
                    : amendmentDocuments,
            ),
    );
});

describe("getConcessionAmendmentComparisonData", () => {
    describe("success", () => {
        it("returns the original and amendment data with the original's concedent name in the header", async () => {
            // Arrange
            const concessionId = amendmentId;

            // Act
            const result =
                await getConcessionAmendmentComparisonData(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                header: {
                    concessionName: originalConcessionName,
                    publicationNumber,
                    concedentName,
                },
                originalBasicData,
                amendmentBasicData,
                originalDocuments,
                amendmentDocuments,
            });
            expect(getConcessionAmendmentViewMock).toHaveBeenCalledWith(
                concessionId,
            );
        });
    });

    describe("failure", () => {
        it("rejects a concession that is not an amendment", async () => {
            // Arrange
            getConcessionAmendmentViewMock.mockResolvedValue({
                kind: "original",
            });

            // Act
            const result =
                await getConcessionAmendmentComparisonData(
                    originalConcessionId,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(getConcessionBasicDataMock).not.toHaveBeenCalled();
        });

        it("reports not found when the original concession has no basic data", async () => {
            // Arrange
            givenBasicData(null, amendmentBasicData);

            // Act
            const result =
                await getConcessionAmendmentComparisonData(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("reports not found when the amendment has no basic data", async () => {
            // Arrange
            givenBasicData(originalBasicData, null);

            // Act
            const result =
                await getConcessionAmendmentComparisonData(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("reports not found when the original concession has no detail", async () => {
            // Arrange
            getConcessionDetailMock.mockResolvedValue(null);

            // Act
            const result =
                await getConcessionAmendmentComparisonData(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
