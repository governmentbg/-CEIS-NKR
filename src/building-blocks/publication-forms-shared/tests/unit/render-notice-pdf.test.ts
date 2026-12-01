import { describe, expect, it, vi } from "vitest";

const { renderPdfMock } = vi.hoisted(() => ({
    renderPdfMock: vi.fn(),
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: () => ({
        renderPdf: renderPdfMock,
    }),
}));

import { renderNoticePdf } from "../../application/export/render-notice-pdf";

const formKey = "ted:cn19";

describe("renderNoticePdf", () => {
    describe("failure", () => {
        it("rejects a provider that renders notices but serializes none when no published output is given", async () => {
            // Arrange
            const answers = {
                formKey,
                providerVersion: "1.14.0",
                repeatableInstances: {},
                values: {},
            };

            // Act
            const rendering = renderNoticePdf({
                answers,
                title: "Notice",
                translate: (keyword: string) => keyword,
                locale: "bg",
                serializedOutput: null,
            } as never);

            // Assert
            await expect(rendering).rejects.toThrow(
                `Provider for form key "${formKey}" renders notices but serializes none.`,
            );
            expect(renderPdfMock).not.toHaveBeenCalled();
        });
    });
});
