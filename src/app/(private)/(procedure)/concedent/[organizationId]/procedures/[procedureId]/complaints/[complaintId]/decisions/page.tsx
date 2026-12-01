import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { ProcedureComplaintDecisionsPage } from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.complaints.detailTitle);
}

export default async function ProcedureComplaintDecisionsRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        procedureId: string;
        complaintId: string;
    }>;
}>) {
    const { organizationId, procedureId, complaintId } = await params;

    return (
        <ProcedureComplaintDecisionsPage
            organizationId={organizationId}
            procedureComplaintId={complaintId}
            procedureId={procedureId}
        />
    );
}
