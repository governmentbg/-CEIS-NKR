import { describe, expect, it, vi } from "vitest";

const { readFileSyncMock, fontRegisterMock } = vi.hoisted(() => ({
    readFileSyncMock: vi.fn(),
    fontRegisterMock: vi.fn(),
}));

vi.mock("node:fs", async (original) => ({
    ...(await original<typeof import("node:fs")>()),
    readFileSync: readFileSyncMock,
}));

vi.mock("@react-pdf/renderer", () => ({
    Font: {
        register: fontRegisterMock,
        registerHyphenationCallback: vi.fn(),
    },
}));

const { ensurePdfFontsRegistered } = await import("../../pdf-fonts");

function woffWithoutTables(): Buffer {
    const woff = Buffer.alloc(44);
    woff.write("wOFF", 0, "latin1");
    woff.writeUInt32BE(0x00010000, 4);
    woff.writeUInt16BE(0, 12);
    return woff;
}

describe("ensurePdfFontsRegistered", () => {
    describe("failure", () => {
        it("throws naming the font when its woff file carries no name table to rename", () => {
            // Arrange
            readFileSyncMock.mockReturnValue(woffWithoutTables());

            // Act
            const register = () => ensurePdfFontsRegistered();

            // Assert
            expect(register).toThrow(/has no "name" table/);
        });
    });
});
