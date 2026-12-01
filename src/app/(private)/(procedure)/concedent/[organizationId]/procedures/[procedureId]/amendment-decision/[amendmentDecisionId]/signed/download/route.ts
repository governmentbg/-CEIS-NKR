import {
    getSignedAmendmentDecisionArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ amendmentDecisionId: string }> },
) {
    const { amendmentDecisionId } = await params;

    return toDecisionArchiveResponse(
        await getSignedAmendmentDecisionArchiveDownload(amendmentDecisionId),
    );
}
