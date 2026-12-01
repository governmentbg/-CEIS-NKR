import { notFound } from "next/navigation";

import {
    getTranslator,
    type Keyword,
} from "@/building-blocks/application/localization";
import {
    isSectionVisibleForAnswers,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { ConcessionPageShell } from "../../concession";
import { concessionExecutionInfoStatusKeyword } from "../application/concession-execution-info-status-keyword";
import { getConcessionExecutionInfoView } from "../application/get-concession-execution-info-view/get-concession-execution-info-view";
import { ConcessionExecutionInfoSectionEditor } from "./concession-execution-info-section-editor";

export async function ConcessionExecutionInfoSectionPage({
    concessionId,
    executionInfoId,
    organizationId,
    sectionId,
}: {
    readonly concessionId: string;
    readonly executionInfoId: string;
    readonly organizationId: string;
    readonly sectionId: string;
}) {
    const [result, t] = await Promise.all([
        getConcessionExecutionInfoView(concessionId, executionInfoId),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.concedentOrganizationId !== organizationId ||
        !result.value.executionInfo
    ) {
        notFound();
    }

    const { executionInfo } = result.value;
    const rootInstancePath = "0";
    const section = executionInfo.model.schema.sections.find(
        (candidate) => candidate.id === sectionId,
    );

    // An unknown section and one the concession's law hides are both absent:
    // the navigation only ever offers visible sections, so either means a URL
    // that no longer addresses anything.
    if (
        !section ||
        !isSectionVisibleForAnswers(
            section,
            executionInfo.model.answers,
            rootInstancePath,
        )
    ) {
        notFound();
    }

    return (
        <ConcessionPageShell
            titleText={withPointNumber(
                t(section.label as Keyword),
                section.pointNumber,
            )}
        >
            <ConcessionExecutionInfoSectionEditor
                executionInfoId={executionInfoId}
                key={`${executionInfoId}:${sectionId}`}
                model={executionInfo.model}
                sectionBasePath={`/concedent/${organizationId}/concessions/${concessionId}/execution-info/${executionInfoId}`}
                sectionId={sectionId}
                status={executionInfo.status}
                statusKeyword={concessionExecutionInfoStatusKeyword(
                    executionInfo.status,
                )}
            />
        </ConcessionPageShell>
    );
}
