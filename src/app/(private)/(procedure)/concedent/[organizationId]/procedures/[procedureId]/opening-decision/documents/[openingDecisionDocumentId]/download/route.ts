import {
    getOpeningDecisionDocumentArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ openingDecisionDocumentId: string }> },
) {
    const { openingDecisionDocumentId } = await params;

    return toDecisionArchiveResponse(
        await getOpeningDecisionDocumentArchiveDownload(
            openingDecisionDocumentId,
        ),
    );
}
