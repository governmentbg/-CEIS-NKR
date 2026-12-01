import { describe, expect, it } from "vitest";

import {
    isEmptyIframe,
    transformExternalEmbedIframe,
    transformExternalEmbedIframeAttribs,
} from "../../sanitize-rich-text-extra-extensions";

describe("transformExternalEmbedIframeAttribs", () => {
    describe("success", () => {
        it("rebuilds src, width, height, allow, and title from the trusted provider config for a valid embed", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "youtube",
                "data-nkr-embed-id": "dQw4w9WgXcQ",
            };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result).toEqual({
                "data-nkr-embed-provider": "youtube",
                "data-nkr-embed-id": "dQw4w9WgXcQ",
                frameborder: "0",
                allowfullscreen: "true",
                referrerpolicy: "strict-origin-when-cross-origin",
                sandbox:
                    "allow-scripts allow-same-origin allow-popups allow-presentation",
                width: "560",
                height: "315",
                allow: "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
                title: "YouTube video player",
                src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
            });
        });

        it("discards a submitted sandbox, allow, referrerpolicy, and src instead of merging them", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "youtube",
                "data-nkr-embed-id": "dQw4w9WgXcQ",
                sandbox: "allow-scripts allow-same-origin allow-top-navigation",
                allow: "camera; microphone; geolocation",
                referrerpolicy: "unsafe-url",
                src: "https://evil.com/phishing",
            };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result?.sandbox).toBe(
                "allow-scripts allow-same-origin allow-popups allow-presentation",
            );
            expect(result?.allow).toBe(
                "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
            );
            expect(result?.referrerpolicy).toBe(
                "strict-origin-when-cross-origin",
            );
            expect(result?.src).toBe(
                "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
            );
        });

        it("grants forms and downloads in the sandbox for a Metabase dashboard embed", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "nkrMetabase",
                "data-nkr-embed-id":
                    "dashboard/3f2b8c1e-7a4d-4e9b-9c6f-1d2e3a4b5c6d",
                sandbox: "allow-scripts allow-top-navigation",
            };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result?.sandbox).toBe(
                "allow-scripts allow-same-origin allow-popups allow-presentation allow-forms allow-downloads allow-popups-to-escape-sandbox",
            );
            expect(result?.src).toBe(
                "https://nkr-metabase.uslugi.io/public/dashboard/3f2b8c1e-7a4d-4e9b-9c6f-1d2e3a4b5c6d",
            );
        });

        it("returns null when the provider is unrecognized", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "vimeo",
                "data-nkr-embed-id": "123456789",
            };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the embed id does not match the provider's id pattern", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "youtube",
                "data-nkr-embed-id": "not-a-valid-id!!",
            };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the provider or embed id is missing", () => {
            // Arrange
            const attribs = { "data-nkr-embed-provider": "youtube" };

            // Act
            const result = transformExternalEmbedIframeAttribs(attribs);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("transformExternalEmbedIframe", () => {
    describe("success", () => {
        it("returns an iframe tag with the rebuilt attributes for a valid embed", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "youtube",
                "data-nkr-embed-id": "dQw4w9WgXcQ",
            };

            // Act
            const result = transformExternalEmbedIframe("iframe", attribs);

            // Assert
            expect(result.tagName).toBe("iframe");
            expect(result.attribs.src).toBe(
                "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
            );
        });

        it("returns an iframe tag with only an empty src and no other attributes for an unrecognized embed", () => {
            // Arrange
            const attribs = {
                "data-nkr-embed-provider": "vimeo",
                "data-nkr-embed-id": "123456789",
                sandbox: "allow-scripts allow-top-navigation",
            };

            // Act
            const result = transformExternalEmbedIframe("iframe", attribs);

            // Assert
            expect(result).toEqual({
                tagName: "iframe",
                attribs: { src: "" },
            });
        });
    });
});

describe("isEmptyIframe", () => {
    describe("success", () => {
        it("returns true for an iframe with no src", () => {
            // Arrange
            const frame = {
                tag: "iframe",
                attribs: {},
                text: "",
                tagPosition: 0,
                mediaChildren: [],
            };

            // Act
            const result = isEmptyIframe(frame);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an iframe with a src", () => {
            // Arrange
            const frame = {
                tag: "iframe",
                attribs: { src: "/concessions" },
                text: "",
                tagPosition: 0,
                mediaChildren: [],
            };

            // Act
            const result = isEmptyIframe(frame);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a non-iframe tag with no src", () => {
            // Arrange
            const frame = {
                tag: "img",
                attribs: {},
                text: "",
                tagPosition: 0,
                mediaChildren: [],
            };

            // Act
            const result = isEmptyIframe(frame);

            // Assert
            expect(result).toBe(false);
        });
    });
});
