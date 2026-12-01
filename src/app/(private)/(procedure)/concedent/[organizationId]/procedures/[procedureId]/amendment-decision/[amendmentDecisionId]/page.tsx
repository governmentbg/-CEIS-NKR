import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    AmendmentDecisionPage,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(
        str.procedures.detail.steps.amendmentDecisionTitle,
    );
}

export default async function ProcedureAmendmentDecisionRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        procedureId: string;
        amendmentDecisionId: string;
    }>;
}>) {
    const { organizationId, procedureId, amendmentDecisionId } = await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    return (
        <AmendmentDecisionPage
            amendmentDecisionId={amendmentDecisionId}
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
