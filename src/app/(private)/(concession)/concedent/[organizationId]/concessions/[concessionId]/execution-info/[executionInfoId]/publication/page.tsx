import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionExecutionInfoPublicationPage,
    concessionAuthorizationService,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.executionInfo.publication.title);
}

export default async function ConcessionExecutionInfoPublicationRoute({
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
        <ConcessionExecutionInfoPublicationPage
            concessionId={concessionId}
            executionInfoId={executionInfoId}
            organizationId={organizationId}
        />
    );
}
