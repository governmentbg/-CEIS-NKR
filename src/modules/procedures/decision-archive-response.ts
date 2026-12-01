import "server-only";

import {
    buildContentDispositionHeader,
    createZipDownloadStream,
} from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { logger } from "@/building-blocks/infrastructure/logging";
import type { DecisionDownloadArchive } from "./decision-download-archive";

// Streams a decision archive to the caller. A failure resolving or opening the
// archive answers 404 rather than leaking which of the two it was; a failure
// once the stream is running aborts the download, which the zip stream itself
// forwards.
export async function toDecisionArchiveResponse(
    archiveResult: Result<DecisionDownloadArchive>,
): Promise<Response> {
    if (!archiveResult.isSuccess) {
        return new Response(null, { status: 404 });
    }

    const streamResult = await createZipDownloadStream(
        archiveResult.value.entries,
    );
    if (!streamResult.isSuccess) {
        // The caller learns nothing beyond 404, so a storage outage would
        // otherwise be indistinguishable from a missing decision in the logs.
        logger.error(
            streamResult.error,
            "procedures.decision.archive-stream-failed",
            { fileName: archiveResult.value.fileName },
        );

        return new Response(null, { status: 404 });
    }

    return new Response(streamResult.value, {
        headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": buildContentDispositionHeader(
                archiveResult.value.fileName,
            ),
        },
    });
}
