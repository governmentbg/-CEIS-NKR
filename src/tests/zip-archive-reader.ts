import { inflateRawSync } from "node:zlib";

// Minimal ZIP reader for tests that assert on a generated archive's contents.
// It walks the central directory (rather than the local headers) because that
// is where a streamed archive records the final compressed sizes.

const endOfCentralDirectorySignature = 0x06054b50;
const centralDirectoryEntrySignature = 0x02014b50;
const localHeaderFixedSize = 30;
const storedCompression = 0;
const deflateCompression = 8;

export type ZipEntries = ReadonlyMap<string, Buffer>;

export function readZipEntries(archive: Buffer): ZipEntries {
    const endOffset = findEndOfCentralDirectory(archive);
    const entryCount = archive.readUInt16LE(endOffset + 10);
    const entries = new Map<string, Buffer>();

    let offset = archive.readUInt32LE(endOffset + 16);

    for (let index = 0; index < entryCount; index++) {
        if (archive.readUInt32LE(offset) !== centralDirectoryEntrySignature) {
            throw new Error(`Corrupt central directory entry at ${offset}.`);
        }

        const compressionMethod = archive.readUInt16LE(offset + 10);
        const compressedSize = archive.readUInt32LE(offset + 20);
        const nameLength = archive.readUInt16LE(offset + 28);
        const extraLength = archive.readUInt16LE(offset + 30);
        const commentLength = archive.readUInt16LE(offset + 32);
        const localOffset = archive.readUInt32LE(offset + 42);
        const name = archive
            .subarray(offset + 46, offset + 46 + nameLength)
            .toString("utf8");

        entries.set(
            name,
            readEntryContent(
                archive,
                localOffset,
                compressedSize,
                compressionMethod,
            ),
        );

        offset += 46 + nameLength + extraLength + commentLength;
    }

    return entries;
}

export function readZipEntryText(archive: Buffer, entryName: string): string {
    const content = readZipEntries(archive).get(entryName);

    if (!content) {
        throw new Error(`The archive has no entry named "${entryName}".`);
    }

    return content.toString("utf8");
}

function readEntryContent(
    archive: Buffer,
    localOffset: number,
    compressedSize: number,
    compressionMethod: number,
): Buffer {
    const nameLength = archive.readUInt16LE(localOffset + 26);
    const extraLength = archive.readUInt16LE(localOffset + 28);
    const start = localOffset + localHeaderFixedSize + nameLength + extraLength;
    const compressed = archive.subarray(start, start + compressedSize);

    if (compressionMethod === storedCompression) {
        return compressed;
    }
    if (compressionMethod === deflateCompression) {
        return inflateRawSync(compressed);
    }

    throw new Error(`Unsupported compression method ${compressionMethod}.`);
}

// The record is variable-length (it ends with an optional comment), so it is
// found by scanning backwards for its signature.
function findEndOfCentralDirectory(archive: Buffer): number {
    for (let offset = archive.length - 22; offset >= 0; offset--) {
        if (archive.readUInt32LE(offset) === endOfCentralDirectorySignature) {
            return offset;
        }
    }

    throw new Error("The buffer is not a ZIP archive.");
}
