import { notFound, redirect } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getProcedureAmendmentView,
    getProcedureBasicData,
    ProcedureAmendmentComparisonSection,
    ProcedurePageShell,
    ProcedurePublicationStep,
    procedureAuthorizationService,
    resolveProcedureManagementEntry,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.publicationTitle);
}

export default async function ProcedurePublicationPage({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    const [, procedure, amendmentView] = await Promise.all([
        procedureAuthorizationService.canManageProcedure(procedureId),
        getProcedureBasicData(procedureId),
        getProcedureAmendmentView(procedureId),
    ]);

    if (!procedure) {
        notFound();
    }

    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;
    const entry = resolveProcedureManagementEntry({
        status: procedure.status,
        isAmendment: amendmentView.kind === "amendment",
    });

    if (entry !== "publication") {
        redirect(`${basePath}/management`);
    }

    return (
        <ProcedurePageShell
            action={
                <ProcedureAmendmentComparisonSection
                    procedureId={procedureId}
                />
            }
            title={str.procedures.detail.steps.publicationTitle}
        >
            <ProcedurePublicationStep
                organizationId={organizationId}
                procedureId={procedureId}
            />
        </ProcedurePageShell>
    );
}
