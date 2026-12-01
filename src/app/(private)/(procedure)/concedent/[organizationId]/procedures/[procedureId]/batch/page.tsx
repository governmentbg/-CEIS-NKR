import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ProcedureBatchClosingReportSection,
    ProcedureBatchPage,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.batchTitle);
}

export default async function ProcedureBatchRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    return (
        <ProcedureBatchPage
            closingSection={
                <ProcedureBatchClosingReportSection
                    organizationId={organizationId}
                    procedureId={procedureId}
                />
            }
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
