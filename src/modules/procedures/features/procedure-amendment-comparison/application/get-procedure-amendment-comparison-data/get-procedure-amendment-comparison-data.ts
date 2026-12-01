import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { getFormSchema } from "@/building-blocks/publication-forms-shared";
import {
    getProcedureAmendmentView,
    getProcedureBasicData,
} from "../../../procedure";
import { getProcedureDocumentsForAmendmentComparison } from "../../../procedure-documents";
import { getProcedureAmendmentPublicationComparisonSource } from "../../../procedure-publication";
import type { ProcedureAmendmentComparisonData } from "../../logic/procedure-amendment-comparison-data";

export async function getProcedureAmendmentComparisonData(
    procedureId: string,
): Promise<Result<ProcedureAmendmentComparisonData>> {
    const amendmentView = await getProcedureAmendmentView(procedureId);

    if (amendmentView.kind !== "amendment") {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notAnAmendment,
        });
    }

    const { amendmentId, originalProcedureId } = amendmentView;

    const [
        originalBasicData,
        amendmentBasicData,
        originalDocuments,
        amendmentDocuments,
        publicationSource,
    ] = await Promise.all([
        getProcedureBasicData(originalProcedureId),
        getProcedureBasicData(amendmentId),
        getProcedureDocumentsForAmendmentComparison(originalProcedureId),
        getProcedureDocumentsForAmendmentComparison(amendmentId),
        getProcedureAmendmentPublicationComparisonSource({
            originalProcedureId,
            amendmentProcedureId: amendmentId,
        }),
    ]);

    if (!originalBasicData || !amendmentBasicData) {
        return failure({
            kind: failureKind.notFound,
            resource: "procedure",
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const publicationFormSchema = publicationSource.amendmentAnswers
        ? await getFormSchema(
              publicationSource.amendmentAnswers.formKey,
              publicationSource.amendmentAnswers.providerVersion,
          )
        : null;

    return success({
        header: {
            concessionName: originalBasicData.concessionName,
            publicationNumber: originalBasicData.publicationNumber,
            concedentName: originalBasicData.concedentName,
        },
        originalBasicData,
        amendmentBasicData,
        originalPublicationAnswers: publicationSource.originalAnswers,
        amendmentPublicationAnswers: publicationSource.amendmentAnswers,
        publicationFormSchema,
        originalDocuments,
        amendmentDocuments,
    });
}
