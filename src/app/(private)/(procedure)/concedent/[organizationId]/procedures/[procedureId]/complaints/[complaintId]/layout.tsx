import { ProcedureComplaintLayout } from "@/modules/procedures";

export default async function ProcedureComplaintRouteLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode;
    params: Promise<{
        organizationId: string;
        procedureId: string;
        complaintId: string;
    }>;
}>) {
    const { organizationId, procedureId, complaintId } = await params;

    return (
        <ProcedureComplaintLayout
            organizationId={organizationId}
            procedureComplaintId={complaintId}
            procedureId={procedureId}
        >
            {children}
        </ProcedureComplaintLayout>
    );
}
