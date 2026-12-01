import { getTranslator, str } from "@/building-blocks/application/localization";
import { NavSubmenu } from "@/components/common/nav-submenu";
import { buildConcessionExecutionInfoNavItems } from "../application/concession-execution-info-nav-items";
import { getConcessionExecutionInfoView } from "../application/get-concession-execution-info-view/get-concession-execution-info-view";

// The open report's pages under the «Информация за изпълнение» entry of the
// step navigation. Rendered only while a report's own pages are on screen; a
// report that cannot be shown leaves the entry a plain link rather than
// replacing the workspace with an error of its own.
export async function ConcessionExecutionInfoNavSubmenu({
    concessionId,
    executionInfoId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly executionInfoId: string;
    readonly organizationId: string;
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
        return null;
    }

    const { executionInfo } = result.value;
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/execution-info/${executionInfoId}`;

    return (
        <div className="pl-6">
            <NavSubmenu
                activePathPrefix={`${basePath}/`}
                completion={null}
                items={buildConcessionExecutionInfoNavItems(
                    executionInfo.model,
                    basePath,
                    t,
                )}
                title={t(str.concessions.executionInfo.nav.formTitle, {
                    year: String(executionInfo.reportingYear),
                })}
            />
        </div>
    );
}
