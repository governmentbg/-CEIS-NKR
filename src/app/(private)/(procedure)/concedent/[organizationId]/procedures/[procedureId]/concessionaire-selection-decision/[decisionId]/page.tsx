import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionaireSelectionDecisionPage,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(
        str.procedures.detail.steps.concessionaireSelectionDecisionTitle,
    );
}

export default async function ProcedureConcessionaireSelectionDecisionRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        procedureId: string;
        decisionId: string;
    }>;
}>) {
    const { organizationId, procedureId, decisionId } = await params;

    await procedureAuthorizationService.canManageProcedureConcessionaireSelectionDecision(
        { concessionaireSelectionDecisionId: decisionId, procedureId },
    );

    return (
        <ConcessionaireSelectionDecisionPage
            concessionaireSelectionDecisionId={decisionId}
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
