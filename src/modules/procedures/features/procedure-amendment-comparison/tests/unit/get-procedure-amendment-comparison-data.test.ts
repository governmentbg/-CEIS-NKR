import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    getAmendmentViewMock,
    getBasicDataMock,
    getDocumentsMock,
    getPublicationSourceMock,
    getFormSchemaMock,
} = vi.hoisted(() => ({
    getAmendmentViewMock: vi.fn(),
    getBasicDataMock: vi.fn(),
    getDocumentsMock: vi.fn(),
    getPublicationSourceMock: vi.fn(),
    getFormSchemaMock: vi.fn(),
}));

vi.mock("../../../procedure", () => ({
    getProcedureAmendmentView: getAmendmentViewMock,
    getProcedureBasicData: getBasicDataMock,
}));
vi.mock("../../../procedure-documents", () => ({
    getProcedureDocumentsForAmendmentComparison: getDocumentsMock,
}));
vi.mock("../../../procedure-publication", () => ({
    getProcedureAmendmentPublicationComparisonSource: getPublicationSourceMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        getFormSchema: getFormSchemaMock,
    }),
);

const { getProcedureAmendmentComparisonData } = await import(
    "../../application/get-procedure-amendment-comparison-data/get-procedure-amendment-comparison-data"
);

const amendmentId = createUuid();
const originalProcedureId = createUuid();
const concedentOrganizationId = createUuid();
const originalConcedentName = "Municipality of Burgas";
const amendedConcedentName = "Burgas City";

function basicData(name: string, concedentName: string) {
    return {
        concessionName: name,
        publicationNumber: "PN-1",
        concedentOrganizationId,
        concedentName,
    };
}

const answers = {
    formKey: "ted:cn-19",
    providerVersion: "1.14.0",
    values: {},
    repeatableInstances: {},
};

beforeEach(() => {
    vi.clearAllMocks();
    getAmendmentViewMock.mockResolvedValue({
        kind: "amendment",
        amendmentId,
        originalProcedureId,
    });
    getBasicDataMock.mockImplementation(async (id: string) =>
        id === originalProcedureId
            ? basicData("Original", originalConcedentName)
            : basicData("Amendment", amendedConcedentName),
    );
    getDocumentsMock.mockResolvedValue([]);
    getPublicationSourceMock.mockResolvedValue({
        originalAnswers: answers,
        amendmentAnswers: null,
    });
    getFormSchemaMock.mockResolvedValue({ formKey: "ted:cn-19" });
});

describe("getProcedureAmendmentComparisonData", () => {
    describe("failure", () => {
        it("refuses a procedure that is not an amendment", async () => {
            // Arrange
            getAmendmentViewMock.mockResolvedValue({ kind: "original" });

            // Act
            const result =
                await getProcedureAmendmentComparisonData(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
            expect(getBasicDataMock).not.toHaveBeenCalled();
        });

        it("reports a comparison whose basic data cannot be loaded", async () => {
            // Arrange
            getBasicDataMock.mockResolvedValue(null);

            // Act
            const result =
                await getProcedureAmendmentComparisonData(amendmentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });
    });

    describe("success", () => {
        it("leaves the schema empty and heads the comparison with the original's concedent name when the amendment has no publication answers", async () => {
            // Arrange
            const procedureId = amendmentId;

            // Act
            const result =
                await getProcedureAmendmentComparisonData(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.header).toEqual({
                concessionName: "Original",
                publicationNumber: "PN-1",
                concedentName: originalConcedentName,
            });
            expect(result.value.publicationFormSchema).toBeNull();
            expect(getFormSchemaMock).not.toHaveBeenCalled();
        });

        it("loads the form schema of the amendment's publication answers", async () => {
            // Arrange
            getPublicationSourceMock.mockResolvedValue({
                originalAnswers: answers,
                amendmentAnswers: answers,
            });

            // Act
            const result =
                await getProcedureAmendmentComparisonData(amendmentId);

            // Assert
            expectSuccessResult(result);
            expect(getFormSchemaMock).toHaveBeenCalledWith(
                answers.formKey,
                answers.providerVersion,
            );
            expect(result.value.publicationFormSchema).toEqual({
                formKey: "ted:cn-19",
            });
            expect(result.value.amendmentBasicData).toEqual(
                basicData("Amendment", amendedConcedentName),
            );
        });
    });
});
