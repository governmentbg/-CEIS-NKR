import { notFound, redirect } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getProcedureAmendmentView,
    getProcedureBasicData,
    ProcedureManagementPage,
    procedureAuthorizationService,
    resolveProcedureManagementEntry,
} from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.managementTitle);
}

export default async function ProcedureManagementRoute({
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

    if (entry !== "management") {
        redirect(`${basePath}/publication`);
    }

    return (
        <ProcedureManagementPage
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
