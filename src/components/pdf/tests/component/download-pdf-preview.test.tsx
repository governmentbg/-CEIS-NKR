import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadPdfPreview } from "../../download-pdf-preview";

const objectUrl = "blob:https://registry.example/3f1c";
const fileName = "obavestenie.pdf";
const pdfBytes = Buffer.from("%PDF-1.7 preview", "utf8");
const pdfBase64 = pdfBytes.toString("base64");
const objectUrlLifetimeMilliseconds = 60_000;

const createObjectUrlMock = vi.fn<(blob: Blob) => string>();
const revokeObjectUrlMock = vi.fn<(url: string) => void>();
const clickedAnchors: HTMLAnchorElement[] = [];

async function readBytes(blob: Blob): Promise<Uint8Array> {
    return new Uint8Array(await blob.arrayBuffer());
}

beforeEach(() => {
    vi.useFakeTimers();
    createObjectUrlMock.mockReset().mockReturnValue(objectUrl);
    revokeObjectUrlMock.mockReset();
    clickedAnchors.length = 0;
    Object.defineProperty(URL, "createObjectURL", {
        value: createObjectUrlMock,
        configurable: true,
        writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
        value: revokeObjectUrlMock,
        configurable: true,
        writable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        function clickAnchor(this: HTMLAnchorElement) {
            clickedAnchors.push(this);
        },
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
});

describe("downloadPdfPreview", () => {
    describe("success", () => {
        it("downloads the decoded bytes as a PDF under the given file name and revokes the object URL once it has outlived the click", async () => {
            // Arrange
            const expectedBytes = new Uint8Array(pdfBytes);

            // Act
            downloadPdfPreview(fileName, pdfBase64);
            vi.advanceTimersByTime(objectUrlLifetimeMilliseconds - 1);
            const revocationsBeforeLifetimeEnds =
                revokeObjectUrlMock.mock.calls.length;
            vi.advanceTimersByTime(1);

            // Assert
            const [blob] = createObjectUrlMock.mock.calls[0];
            expect(blob.type).toBe("application/pdf");
            expect(await readBytes(blob)).toEqual(expectedBytes);
            expect(clickedAnchors).toHaveLength(1);
            expect(clickedAnchors[0].href).toBe(objectUrl);
            expect(clickedAnchors[0].download).toBe(fileName);
            expect(revocationsBeforeLifetimeEnds).toBe(0);
            expect(revokeObjectUrlMock).toHaveBeenCalledExactlyOnceWith(
                objectUrl,
            );
        });
    });

    describe("failure", () => {
        it("throws for malformed base64 and creates no download", () => {
            // Arrange
            const malformedBase64 = "%%% not base64 %%%";

            // Act
            const download = () =>
                downloadPdfPreview(fileName, malformedBase64);

            // Assert
            expect(download).toThrow();
            expect(createObjectUrlMock).not.toHaveBeenCalled();
            expect(clickedAnchors).toHaveLength(0);
        });
    });
});
