import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { getFormForEditing: vi.fn() },
    }),
);
vi.mock(
    "../../infrastructure/concession-execution-info-read-only-repository",
    () => ({
        concessionExecutionInfoReadOnlyRepository: { findById: vi.fn() },
    }),
);
vi.mock("../../application/concession-execution-info-binding-resolver", () => ({
    createConcessionExecutionInfoBindingResolver: vi.fn(),
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { getConcession } from "../../../concession";
import { createConcessionExecutionInfoBindingResolver } from "../../application/concession-execution-info-binding-resolver";
import { getConcessionExecutionInfoView } from "../../application/get-concession-execution-info-view/get-concession-execution-info-view";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import {
    buildConcession,
    fixtureConcedentOrganizationId,
    fixtureConcessionId,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const getConcessionMock = vi.mocked(getConcession);
const findExecutionInfoMock = vi.mocked(
    concessionExecutionInfoReadOnlyRepository.findById,
);
const getFormForEditingMock = vi.mocked(
    publicationFormService.getFormForEditing,
);
const createResolverMock = vi.mocked(
    createConcessionExecutionInfoBindingResolver,
);

const publishedAt = new Date("2026-10-10T08:00:00.000Z");
const editModel = { sections: [] } as never;
const ownRecord = {
    id: fixtureExecutionInfoId,
    concessionId: fixtureConcessionId,
    publicationFormId: fixturePublicationFormId,
    reportingYear: fixtureReportingYear,
    publishedAt,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getConcessionExecutionInfoView", () => {
    describe("success", () => {
        it("returns the report with its editing model when it belongs to the concession", async () => {
            // Arrange
            const concession = buildConcession();
            const resolver = vi.fn();
            getConcessionMock.mockResolvedValue(concession);
            findExecutionInfoMock.mockResolvedValue(ownRecord);
            createResolverMock.mockReturnValue(resolver as never);
            getFormForEditingMock.mockResolvedValue(
                success({
                    status: PublicationFormStatus.Submitted,
                    model: editModel,
                }) as never,
            );

            // Act
            const result = await getConcessionExecutionInfoView(
                fixtureConcessionId,
                fixtureExecutionInfoId,
            );

            // Assert
            expect(createResolverMock).toHaveBeenCalledWith(
                concession,
                ownRecord,
            );
            expect(getFormForEditingMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
                resolver,
            );
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    concessionId: fixtureConcessionId,
                    concedentOrganizationId: fixtureConcedentOrganizationId,
                    executionInfo: {
                        executionInfoId: fixtureExecutionInfoId,
                        reportingYear: fixtureReportingYear,
                        status: PublicationFormStatus.Submitted,
                        publishedAt,
                        model: editModel,
                    },
                },
            });
        });

        it("returns no report when it belongs to another concession", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildConcession());
            findExecutionInfoMock.mockResolvedValue({
                ...ownRecord,
                concessionId: "019ee082-1de6-7000-a92b-01af505a2bc7",
            });

            // Act
            const result = await getConcessionExecutionInfoView(
                fixtureConcessionId,
                fixtureExecutionInfoId,
            );

            // Assert
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    concessionId: fixtureConcessionId,
                    concedentOrganizationId: fixtureConcedentOrganizationId,
                    executionInfo: null,
                },
            });
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });

        it("returns no report when the report does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildConcession());
            findExecutionInfoMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionExecutionInfoView(
                fixtureConcessionId,
                fixtureExecutionInfoId,
            );

            // Assert
            expect(result).toMatchObject({
                value: { executionInfo: null },
            });
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("returns not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);
            findExecutionInfoMock.mockResolvedValue(ownRecord);

            // Act
            const result = await getConcessionExecutionInfoView(
                fixtureConcessionId,
                fixtureExecutionInfoId,
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.notFound },
            });
            expect(getFormForEditingMock).not.toHaveBeenCalled();
        });

        it("returns the editing failure when the form cannot be loaded", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildConcession());
            findExecutionInfoMock.mockResolvedValue(ownRecord);
            const editingFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForms.errors.notFound",
            });
            getFormForEditingMock.mockResolvedValue(editingFailure as never);

            // Act
            const result = await getConcessionExecutionInfoView(
                fixtureConcessionId,
                fixtureExecutionInfoId,
            );

            // Assert
            expect(result).toBe(editingFailure);
        });
    });
});
