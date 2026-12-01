import { describe, expect, it } from "vitest";

import {
    buildExternalEmbedSrc,
    detectExternalEmbed,
    isExternalEmbedProviderKey,
} from "../../external-embed";

describe("detectExternalEmbed", () => {
    describe("success", () => {
        it.each(["dashboard", "question"])(
            "detects and rebuilds an NKR Metabase public %s URL",
            (kind) => {
                // Arrange
                const embedId = `${kind}/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8`;
                const url = `https://nkr-metabase.uslugi.io/public/${embedId}`;

                // Act
                const result = detectExternalEmbed(url);
                const src = buildExternalEmbedSrc("nkrMetabase", embedId);

                // Assert
                expect(result).toEqual({ provider: "nkrMetabase", embedId });
                expect(src).toBe(url);
            },
        );

        it.each([
            "https://nkr-metabase.uslugi.io/dashboard/12-overview",
            "https://nkr-metabase.uslugi.io/public/dashboard/not-a-uuid",
            "https://nkr-metabase.uslugi.io.evil.example/public/dashboard/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8",
        ])("returns null for an unsupported Metabase URL: %s", (url) => {
            // Arrange
            const rawUrl = url;

            // Act
            const result = detectExternalEmbed(rawUrl);

            // Assert
            expect(result).toBeNull();
        });

        it("detects a YouTube watch URL with a v query parameter", () => {
            // Arrange
            const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "youtube",
                embedId: "dQw4w9WgXcQ",
            });
        });

        it("detects a youtu.be short URL", () => {
            // Arrange
            const url = "https://youtu.be/dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "youtube",
                embedId: "dQw4w9WgXcQ",
            });
        });

        it("detects a shorts URL", () => {
            // Arrange
            const url = "https://www.youtube.com/shorts/dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "youtube",
                embedId: "dQw4w9WgXcQ",
            });
        });

        it("detects an already-canonical embed URL", () => {
            // Arrange
            const url = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "youtube",
                embedId: "dQw4w9WgXcQ",
            });
        });

        it("returns null for a URL from an unsupported provider", () => {
            // Arrange
            const url = "https://example.com/watch?v=dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a malformed URL", () => {
            // Arrange
            const url = "not a url";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a YouTube watch URL with a missing video id", () => {
            // Arrange
            const url = "https://www.youtube.com/watch";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a YouTube URL with an invalid video id", () => {
            // Arrange
            const url = "https://youtu.be/not-eleven-chars";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a youtu.be URL without a video id", () => {
            // Arrange
            const url = "https://youtu.be/";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a YouTube URL that is not a video page", () => {
            // Arrange
            const url = "https://www.youtube.com/channel/dQw4w9WgXcQ";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("detects an NKR Spravki public dashboard URL", () => {
            // Arrange
            const url =
                "https://nkrspravki.government.bg/public/dashboard/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "nkrSpravki",
                embedId: "dashboard/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8",
            });
        });

        it("detects an NKR Spravki public question URL", () => {
            // Arrange
            const url =
                "https://nkrspravki.government.bg/public/question/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toEqual({
                provider: "nkrSpravki",
                embedId: "question/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8",
            });
        });

        it("returns null for an NKR Spravki authenticated dashboard URL", () => {
            // Arrange
            const url =
                "https://nkrspravki.government.bg/dashboard/12-concessions-overview";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for an NKR Spravki public URL with an invalid id", () => {
            // Arrange
            const url =
                "https://nkrspravki.government.bg/public/dashboard/not-a-uuid";

            // Act
            const result = detectExternalEmbed(url);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("buildExternalEmbedSrc", () => {
    describe("success", () => {
        it("returns null for an invalid NKR Metabase embed id", () => {
            // Arrange
            const id = "dashboard/not-a-uuid";

            // Act
            const result = buildExternalEmbedSrc("nkrMetabase", id);

            // Assert
            expect(result).toBeNull();
        });

        it("builds a youtube-nocookie.com embed src for a valid video id", () => {
            // Arrange
            const provider = "youtube";
            const id = "dQw4w9WgXcQ";

            // Act
            const result = buildExternalEmbedSrc(provider, id);

            // Assert
            expect(result).toBe(
                "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
            );
        });

        it("builds an nkrspravki.government.bg embed src for a valid dashboard id", () => {
            // Arrange
            const provider = "nkrSpravki";
            const id = "dashboard/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8";

            // Act
            const result = buildExternalEmbedSrc(provider, id);

            // Assert
            expect(result).toBe(
                "https://nkrspravki.government.bg/public/dashboard/3a1b2c3d-4e5f-6789-a1b2-c3d4e5f6a7b8",
            );
        });

        it("returns null for an unrecognized provider", () => {
            // Arrange
            const provider = "vimeo";
            const id = "dQw4w9WgXcQ";

            // Act
            const result = buildExternalEmbedSrc(provider, id);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for an invalid id on a known provider", () => {
            // Arrange
            const provider = "youtube";
            const id = "not-a-valid-id!!";

            // Act
            const result = buildExternalEmbedSrc(provider, id);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("isExternalEmbedProviderKey", () => {
    describe("success", () => {
        it("returns true for a known provider", () => {
            // Arrange
            const value = "youtube";

            // Act
            const result = isExternalEmbedProviderKey(value);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for the NKR Spravki provider", () => {
            // Arrange
            const value = "nkrSpravki";

            // Act
            const result = isExternalEmbedProviderKey(value);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an unknown provider", () => {
            // Arrange
            const value = "vimeo";

            // Act
            const result = isExternalEmbedProviderKey(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});
