import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionExecutionInfoPage,
    concessionAuthorizationService,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.executionInfo.title);
}

export default async function ConcessionExecutionInfoRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    await concessionAuthorizationService.canManageConcession(concessionId);

    return (
        <ConcessionExecutionInfoPage
            concessionId={concessionId}
            organizationId={organizationId}
        />
    );
}
