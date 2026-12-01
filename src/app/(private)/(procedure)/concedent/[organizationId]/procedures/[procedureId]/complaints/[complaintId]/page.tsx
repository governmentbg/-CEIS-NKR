import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { ProcedureComplaintDataPage } from "@/modules/procedures";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.complaints.detailTitle);
}

export default async function ProcedureComplaintDataRoute({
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
        <ProcedureComplaintDataPage
            organizationId={organizationId}
            procedureComplaintId={complaintId}
            procedureId={procedureId}
        />
    );
}
