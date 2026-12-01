import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    getConcessionAmendmentView,
    getConcessionBasicData,
    getConcessionDetail,
} from "../../../concession";
import { getConcessionDocumentsForAmendmentComparison } from "../../../concession-documents";
import type { ConcessionAmendmentComparisonData } from "../../logic/concession-amendment-comparison-data";

export async function getConcessionAmendmentComparisonData(
    concessionId: string,
): Promise<Result<ConcessionAmendmentComparisonData>> {
    const amendmentView = await getConcessionAmendmentView(concessionId);

    if (amendmentView.kind !== "amendment") {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notAnAmendment,
        });
    }

    const { amendmentId, originalConcessionId } = amendmentView;

    const [
        originalBasicData,
        amendmentBasicData,
        originalDetail,
        originalDocuments,
        amendmentDocuments,
    ] = await Promise.all([
        getConcessionBasicData(originalConcessionId),
        getConcessionBasicData(amendmentId),
        getConcessionDetail(originalConcessionId),
        getConcessionDocumentsForAmendmentComparison(originalConcessionId),
        getConcessionDocumentsForAmendmentComparison(amendmentId),
    ]);

    if (!originalBasicData || !amendmentBasicData || !originalDetail) {
        return failure({
            kind: failureKind.notFound,
            resource: "concession",
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    return success({
        header: {
            concessionName: originalDetail.concessionName,
            publicationNumber: originalDetail.publicationNumber,
            concedentName: originalBasicData.concedentName,
        },
        originalBasicData,
        amendmentBasicData,
        originalDocuments,
        amendmentDocuments,
    });
}
