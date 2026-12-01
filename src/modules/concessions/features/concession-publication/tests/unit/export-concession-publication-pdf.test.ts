import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

const { findFormMock, exportPdfMock, createConcessionBindingResolverMock } =
    vi.hoisted(() => ({
        findFormMock: vi.fn(),
        exportPdfMock: vi.fn(),
        createConcessionBindingResolverMock: vi.fn(),
    }));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormReadOnlyRepository: { findById: findFormMock },
    publicationFormService: { exportPdf: exportPdfMock },
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    createConcessionBindingResolver: createConcessionBindingResolverMock,
}));

const { exportConcessionPublicationPdf } = await import(
    "../../application/export-concession-publication-pdf/export-concession-publication-pdf"
);

const publicationFormId = createUuid();
const concession = { id: createUuid() };
const target = { concession: concession as never, publicationFormId };
const resolver = { resolve: vi.fn() };

beforeEach(() => {
    vi.clearAllMocks();
    createConcessionBindingResolverMock.mockReturnValue(resolver);
});

describe("exportConcessionPublicationPdf", () => {
    describe("success", () => {
        it("exports the form with its title keyword and the publication's concession bindings", async () => {
            // Arrange
            findFormMock.mockResolvedValue({
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            });
            const exported = success({ fileName: "notice.pdf" });
            exportPdfMock.mockResolvedValue(exported);

            // Act
            const result = await exportConcessionPublicationPdf(target);

            // Assert
            expectSuccessResult(result);
            expect(findFormMock).toHaveBeenCalledWith(publicationFormId);
            expect(createConcessionBindingResolverMock).toHaveBeenCalledWith(
                concession,
            );
            expect(exportPdfMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.concessions.publication.formNames.bgAwardNotice,
                resolver,
            });
            expect(result).toBe(exported);
        });
    });

    describe("failure", () => {
        it("reports the publication form as not found when it is missing", async () => {
            // Arrange
            findFormMock.mockResolvedValue(null);

            // Act
            const result = await exportConcessionPublicationPdf(target);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(result.error.resource).toBe("publicationForm");
            expect(exportPdfMock).not.toHaveBeenCalled();
        });
    });
});
