import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getProcedureConcessionaireSelectionView,
    getProcedureTerminationView,
    ProcedureConcessionaireSelectionActions,
    ProcedureConcessionaireSelectionDecisionRows,
    ProcedureDecisionsPage,
    ProcedureTerminationActions,
    ProcedureTerminationDecisionRow,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.decisionsTitle);
}

export default async function ProcedureDecisionsRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    const [terminationView, selectionView] = await Promise.all([
        getProcedureTerminationView(procedureId),
        getProcedureConcessionaireSelectionView(procedureId),
    ]);

    return (
        <ProcedureDecisionsPage
            action={
                <div className="flex flex-wrap items-center gap-2">
                    <ProcedureConcessionaireSelectionActions
                        organizationId={organizationId}
                        view={selectionView}
                    />
                    <ProcedureTerminationActions
                        organizationId={organizationId}
                        view={terminationView}
                    />
                </div>
            }
            concessionaireSelectionRows={
                <ProcedureConcessionaireSelectionDecisionRows
                    organizationId={organizationId}
                    view={selectionView}
                />
            }
            organizationId={organizationId}
            procedureId={procedureId}
            terminationDecisionRow={
                <ProcedureTerminationDecisionRow
                    organizationId={organizationId}
                    view={terminationView}
                />
            }
        />
    );
}
