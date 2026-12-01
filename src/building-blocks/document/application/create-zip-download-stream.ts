import "server-only";

import { Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { str } from "../../application/localization/keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../domain/result";
import { documentService } from "./document-service";

export type ZipDownloadFileEntry = {
    readonly type: "file";
    readonly documentId: string;
    readonly relativePath: string;
};

export type ZipDownloadEntry =
    | ZipDownloadFileEntry
    | {
          readonly type: "directory";
          readonly relativePath: string;
      };

const MaxConcurrentStreamOpens = 4;

// archiver's own `finalize()` promise only resolves once every byte has been
// emitted, which requires a consumer already reading - so it's intentionally
// not awaited here. Once returned, `Readable.toWeb` forwards the underlying
// stream's `error` event into the resulting Web ReadableStream's error state,
// which is how a mid-stream blob-storage failure (after headers are already
// sent) surfaces as an aborted download instead of a silently truncated one.
export async function createZipDownloadStream(
    entries: readonly ZipDownloadEntry[],
): Promise<Result<ReadableStream<Uint8Array>>> {
    const unsafeEntry = entries.find(
        (entry) => !hasSafeRelativePath(entry.relativePath),
    );
    if (unsafeEntry) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.validation.invalid,
            resource: "zipDownloadEntry",
        });
    }

    const fileEntries = entries.filter(
        (entry): entry is ZipDownloadFileEntry => entry.type === "file",
    );

    const openedStreamResults = await mapWithConcurrencyLimit(
        fileEntries,
        MaxConcurrentStreamOpens,
        (entry) => documentService.createReadStream(entry.documentId),
    );

    const archive = new ZipArchive();
    const streamsByEntry = new Map<ZipDownloadFileEntry, Readable>();

    for (const [index, streamResult] of openedStreamResults.entries()) {
        if (streamResult.isSuccess) {
            streamsByEntry.set(fileEntries[index], streamResult.value.stream);
        }
    }

    const failedResult = openedStreamResults.find(
        (streamResult) => !streamResult.isSuccess,
    );
    if (failedResult) {
        for (const opened of streamsByEntry.values()) {
            opened.destroy();
        }
        archive.destroy();
        return failedResult;
    }

    for (const entry of entries) {
        if (entry.type === "directory") {
            archive.append(Buffer.alloc(0), {
                name: entry.relativePath,
                type: "directory",
            });
            continue;
        }

        const stream = streamsByEntry.get(entry);
        if (!stream) {
            continue;
        }
        archive.append(stream, { name: entry.relativePath });
    }

    archive.finalize().catch(() => {
        // Stream-level errors are already surfaced through `Readable.toWeb(archive)` below.
        // This catch only prevents an unhandled promise rejection from crashing the process.
    });

    return success(Readable.toWeb(archive) as ReadableStream<Uint8Array>);
}

function hasSafeRelativePath(relativePath: string): boolean {
    if (relativePath.includes("\\")) {
        return false;
    }

    const segments = relativePath.split("/");
    return segments.every(
        (segment) => segment.length > 0 && segment !== "." && segment !== "..",
    );
}

async function mapWithConcurrencyLimit<TItem, TResult>(
    items: readonly TItem[],
    concurrencyLimit: number,
    mapItem: (item: TItem) => Promise<TResult>,
): Promise<TResult[]> {
    const results: TResult[] = new Array(items.length);
    let nextIndex = 0;

    async function runWorker(): Promise<void> {
        while (nextIndex < items.length) {
            const currentIndex = nextIndex;
            nextIndex += 1;
            results[currentIndex] = await mapItem(items[currentIndex]);
        }
    }

    await Promise.all(
        Array.from({ length: Math.min(concurrencyLimit, items.length) }, () =>
            runWorker(),
        ),
    );

    return results;
}
