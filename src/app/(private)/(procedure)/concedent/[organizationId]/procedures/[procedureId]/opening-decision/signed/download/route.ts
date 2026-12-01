import { notFound } from "next/navigation";

import {
    getOpeningDecisionByProcedureId,
    getSignedOpeningDecisionArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ procedureId: string }> },
) {
    const { procedureId } = await params;
    const openingDecision = await getOpeningDecisionByProcedureId(procedureId);

    if (!openingDecision) {
        notFound();
    }

    return toDecisionArchiveResponse(
        await getSignedOpeningDecisionArchiveDownload(openingDecision.id),
    );
}
