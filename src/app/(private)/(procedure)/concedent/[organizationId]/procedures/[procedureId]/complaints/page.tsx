import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { ProcedureComplaintsPage } from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.complaintsTitle);
}

export default async function ProcedureComplaintsRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    return (
        <ProcedureComplaintsPage
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
