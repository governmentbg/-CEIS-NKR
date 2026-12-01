import {
    getAmendmentDecisionDocumentArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";

// The segment is named [documentId] rather than [amendmentDecisionDocumentId]
// deliberately: the longer name pushed this route's compiled artifacts past
// the Windows MAX_PATH limit, which broke the route on Windows machines.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ documentId: string }> },
) {
    const { documentId } = await params;

    return toDecisionArchiveResponse(
        await getAmendmentDecisionDocumentArchiveDownload(documentId),
    );
}
