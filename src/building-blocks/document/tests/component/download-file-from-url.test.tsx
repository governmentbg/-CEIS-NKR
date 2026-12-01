import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadFileFromUrl } from "../../application/download-file-from-url";

const sameOriginPath = "/documents/contract.pdf";
const storageOrigin = "https://storage.example.test";
const presignedUrl = `${storageOrigin}/bucket/cloud-name?X-Amz-Signature=signature`;
const objectUrl = "blob:https://registry.example.test/object-id";
const contractFileName = "contract.pdf";
const contentDispositionHeader = `attachment; filename="${contractFileName}"`;
const oneMinuteMilliseconds = 60_000;

const fetchMock = vi.fn<typeof fetch>();
const createObjectUrlMock = vi.fn<(object: Blob) => string>();
const revokeObjectUrlMock = vi.fn<(url: string) => void>();
const clickedAnchors: { href: string; download: string }[] = [];

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    vi.stubGlobal("fetch", fetchMock);
    createObjectUrlMock.mockReturnValue(objectUrl);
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
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
        this: HTMLAnchorElement,
    ) {
        clickedAnchors.push({ href: this.href, download: this.download });
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
    createObjectUrlMock.mockReset();
    revokeObjectUrlMock.mockReset();
    clickedAnchors.length = 0;
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
});

describe("downloadFileFromUrl", () => {
    describe("success", () => {
        it("clicks a native download anchor for a same-origin URL without fetching it", async () => {
            // Arrange
            const expectedHref = new URL(
                sameOriginPath,
                window.location.origin,
            ).toString();

            // Act
            const result = await downloadFileFromUrl(sameOriginPath);

            // Assert
            expect(result).toBe(true);
            expect(fetchMock).not.toHaveBeenCalled();
            expect(clickedAnchors).toEqual([
                { href: expectedHref, download: "" },
            ]);
        });

        it("fetches a cross-origin URL into a blob and clicks an anchor named after the response", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response(new Blob(["contract"]), {
                    status: 200,
                    headers: {
                        "content-disposition": contentDispositionHeader,
                    },
                }),
            );

            // Act
            const result = await downloadFileFromUrl(presignedUrl);

            // Assert
            expect(result).toBe(true);
            expect(fetchMock).toHaveBeenCalledWith(new URL(presignedUrl));
            expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
            expect(clickedAnchors).toEqual([
                { href: objectUrl, download: contractFileName },
            ]);
        });

        it("revokes the object URL after the download has had time to start", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response(new Blob(["contract"]), { status: 200 }),
            );
            await downloadFileFromUrl(presignedUrl);

            // Act
            vi.advanceTimersByTime(oneMinuteMilliseconds - 1);
            const revokedBeforeLifetime = revokeObjectUrlMock.mock.calls.length;
            vi.advanceTimersByTime(1);

            // Assert
            expect(revokedBeforeLifetime).toBe(0);
            expect(revokeObjectUrlMock).toHaveBeenCalledWith(objectUrl);
        });
    });

    describe("failure", () => {
        it("returns false without a download when the storage origin answers with an error status", async () => {
            // Arrange
            fetchMock.mockResolvedValue(new Response(null, { status: 403 }));

            // Act
            const result = await downloadFileFromUrl(presignedUrl);

            // Assert
            expect(result).toBe(false);
            expect(createObjectUrlMock).not.toHaveBeenCalled();
            expect(clickedAnchors).toEqual([]);
        });

        it("returns false without a download when the cross-origin fetch is rejected", async () => {
            // Arrange
            fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

            // Act
            const result = await downloadFileFromUrl(presignedUrl);

            // Assert
            expect(result).toBe(false);
            expect(createObjectUrlMock).not.toHaveBeenCalled();
            expect(clickedAnchors).toEqual([]);
        });
    });
});
