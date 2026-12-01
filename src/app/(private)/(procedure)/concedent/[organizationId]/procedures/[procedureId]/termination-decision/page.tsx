import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    procedureAuthorizationService,
    TerminationDecisionPage,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(
        str.procedures.detail.steps.terminationDecisionTitle,
    );
}

export default async function ProcedureTerminationDecisionRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    return (
        <TerminationDecisionPage
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
