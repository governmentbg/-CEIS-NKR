import {
    getRequestLocale,
    getTranslator,
} from "@/building-blocks/application/localization";
import { getConcessionAmendmentComparisonData } from "../application/get-concession-amendment-comparison-data/get-concession-amendment-comparison-data";
import { buildConcessionAmendmentComparison } from "../logic/build-concession-amendment-comparison";
import { ConcessionAmendmentComparisonButton } from "./concession-amendment-comparison-button";

// Renders nothing on the original's own publication page — only an amendment
// has something to compare against.
export async function ConcessionAmendmentComparisonSection({
    concessionId,
}: {
    readonly concessionId: string;
}) {
    const dataResult = await getConcessionAmendmentComparisonData(concessionId);

    if (!dataResult.isSuccess) {
        return null;
    }

    const [locale, translate] = await Promise.all([
        getRequestLocale(),
        getTranslator(),
    ]);

    const view = buildConcessionAmendmentComparison(
        dataResult.value,
        locale,
        translate,
        new Date(),
    );

    return (
        <ConcessionAmendmentComparisonButton
            concessionId={concessionId}
            view={view}
        />
    );
}
