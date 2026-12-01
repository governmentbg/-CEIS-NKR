import {
    getRequestLocale,
    getTranslator,
} from "@/building-blocks/application/localization";
import { getProcedureAmendmentComparisonData } from "../application/get-procedure-amendment-comparison-data/get-procedure-amendment-comparison-data";
import { buildProcedureAmendmentComparison } from "../logic/build-procedure-amendment-comparison";
import { ProcedureAmendmentComparisonButton } from "./procedure-amendment-comparison-button";

// Renders nothing on the original's own publication page — only an amendment
// has something to compare against.
export async function ProcedureAmendmentComparisonSection({
    procedureId,
}: {
    readonly procedureId: string;
}) {
    const dataResult = await getProcedureAmendmentComparisonData(procedureId);

    if (!dataResult.isSuccess) {
        return null;
    }

    const [locale, translate] = await Promise.all([
        getRequestLocale(),
        getTranslator(),
    ]);

    const view = buildProcedureAmendmentComparison(
        dataResult.value,
        locale,
        translate,
        new Date(),
    );

    return (
        <ProcedureAmendmentComparisonButton
            procedureId={procedureId}
            view={view}
        />
    );
}
