import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ProcedurePageShell,
    ProcedurePublicationOverview,
    procedureAuthorizationService,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.publicationFormTitle);
}

export default async function ProcedurePublicationFormPage({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    await procedureAuthorizationService.canManageProcedure(procedureId);

    return (
        <ProcedurePageShell
            title={str.procedures.detail.steps.publicationFormTitle}
        >
            <ProcedurePublicationOverview
                organizationId={organizationId}
                procedureId={procedureId}
            />
        </ProcedurePageShell>
    );
}
