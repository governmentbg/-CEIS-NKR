import { beforeEach, describe, expect, it, vi } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";

const renderNoticeMock = vi.fn();

vi.mock("../../infrastructure/eforms/ted-enotice-client", () => ({
    getTedENoticeClient: () => ({ renderNotice: renderNoticeMock }),
}));

const noticeXml = `<?xml version="1.0" encoding="UTF-8"?>
<ContractNotice><cbc:SubTypeCode listName="notice-subtype">19</cbc:SubTypeCode></ContractNotice>`;

const renderedPdf = Buffer.from("%PDF-1.7 rendered by TED", "utf8");

function renderPdf(serializedOutput: string): Promise<Buffer> {
    const render = eformsProvider.renderPdf;
    if (!render) {
        throw new Error("Expected the eForms provider to render a PDF.");
    }
    return render(serializedOutput);
}

function renderRequest(): { noticeXml: string; language: string } {
    return renderNoticeMock.mock.calls[0][0];
}

describe("eformsProvider.renderPdf", () => {
    beforeEach(() => {
        renderNoticeMock.mockReset();
        renderNoticeMock.mockResolvedValue({
            status: 200,
            contentType: "application/pdf",
            content: renderedPdf,
        });
    });

    describe("success", () => {
        it("returns the document bytes TED rendered", async () => {
            // Act
            const content = await renderPdf(noticeXml);

            // Assert
            expect(content).toEqual(renderedPdf);
        });

        it("sends the notice it was given untouched, in Bulgarian", async () => {
            // Act
            await renderPdf(noticeXml);

            // Assert
            const request = renderRequest();
            expect(request.noticeXml).toBe(noticeXml);
            expect(request.language).toBe("bg");
        });
    });

    describe("failure", () => {
        it("propagates a TED rendering outage to the caller", async () => {
            // Arrange
            const outage = new Error("TED API request failed with status 500.");
            renderNoticeMock.mockRejectedValue(outage);

            // Act
            const rendering = renderPdf(noticeXml);

            // Assert
            await expect(rendering).rejects.toThrow(outage);
        });
    });
});
