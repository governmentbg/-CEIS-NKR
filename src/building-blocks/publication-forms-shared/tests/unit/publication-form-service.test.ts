import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    getFormSchema: vi.fn(),
    getFormPreview: vi.fn(),
    exportPublicationFormPdf: vi.fn(),
}));

vi.mock("../../application/catalog/get-form-schema", () => ({
    getFormSchema: mocks.getFormSchema,
}));
vi.mock("../../application/editing/get-form-preview", () => ({
    getFormPreview: mocks.getFormPreview,
}));
vi.mock("../../application/export/export-publication-form-pdf", () => ({
    exportPublicationFormPdf: mocks.exportPublicationFormPdf,
}));

import { success } from "../../../domain/result";
import type { ExportPublicationFormPdfInput } from "../../application/export/export-publication-form-pdf";
import { publicationFormService } from "../../application/publication-form-service";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const formKey = TedPublicationFormKey.ConcessionNotice;
const version = "1.14.0";
const resolver = { resolve: vi.fn() } as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publicationFormService.getFormSchema", () => {
    describe("success", () => {
        it("returns the schema loaded for the form key and version", async () => {
            // Arrange
            const schema = { nodes: {} };
            mocks.getFormSchema.mockResolvedValue(schema);

            // Act
            const result = await publicationFormService.getFormSchema(
                formKey,
                version,
            );

            // Assert
            expect(mocks.getFormSchema).toHaveBeenCalledWith(formKey, version);
            expect(result).toBe(schema);
        });
    });
});

describe("publicationFormService.getFormPreview", () => {
    describe("success", () => {
        it("returns the preview built for the form key, version and binding resolver", async () => {
            // Arrange
            const preview = success({ sections: [] });
            mocks.getFormPreview.mockResolvedValue(preview);

            // Act
            const result = await publicationFormService.getFormPreview(
                formKey,
                version,
                resolver,
            );

            // Assert
            expect(mocks.getFormPreview).toHaveBeenCalledWith(
                formKey,
                version,
                resolver,
            );
            expect(result).toBe(preview);
        });
    });
});

describe("publicationFormService.exportPdf", () => {
    describe("success", () => {
        it("returns the PDF export produced for the given input", async () => {
            // Arrange
            const input = {
                publicationFormId: "019ee082-1de6-7000-a92b-01af505a2bb6",
                titleKeyword: "publicationForms.export.title",
            } as unknown as ExportPublicationFormPdfInput;
            const exported = success({ fileName: "notice.pdf" });
            mocks.exportPublicationFormPdf.mockResolvedValue(exported);

            // Act
            const result = await publicationFormService.exportPdf(input);

            // Assert
            expect(mocks.exportPublicationFormPdf).toHaveBeenCalledWith(input);
            expect(result).toBe(exported);
        });
    });
});
