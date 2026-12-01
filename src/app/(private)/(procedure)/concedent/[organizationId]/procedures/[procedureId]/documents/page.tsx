import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { ProcedureDocumentsPage } from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.detail.steps.documentsTitle);
}

export default async function ProcedureDocumentsRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    return (
        <ProcedureDocumentsPage
            organizationId={organizationId}
            procedureId={procedureId}
        />
    );
}
