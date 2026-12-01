import {
    ConcessionExecutionInfoNavSubmenu,
    concessionAuthorizationService,
} from "@/modules/concessions";

export default async function ConcessionExecutionInfoFormNavRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        concessionId: string;
        executionInfoId: string;
    }>;
}>) {
    const { organizationId, concessionId, executionInfoId } = await params;

    await concessionAuthorizationService.canManageConcessionExecutionInfo({
        executionInfoId,
        concessionId,
    });

    return (
        <ConcessionExecutionInfoNavSubmenu
            concessionId={concessionId}
            executionInfoId={executionInfoId}
            organizationId={organizationId}
        />
    );
}
