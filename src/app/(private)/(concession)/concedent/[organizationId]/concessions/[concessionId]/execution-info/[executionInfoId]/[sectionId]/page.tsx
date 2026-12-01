import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionExecutionInfoSectionPage,
    concessionAuthorizationService,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.executionInfo.title);
}

export default async function ConcessionExecutionInfoSectionRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        concessionId: string;
        executionInfoId: string;
        sectionId: string;
    }>;
}>) {
    const { organizationId, concessionId, executionInfoId, sectionId } =
        await params;

    await concessionAuthorizationService.canManageConcessionExecutionInfo({
        executionInfoId,
        concessionId,
    });

    return (
        <ConcessionExecutionInfoSectionPage
            concessionId={concessionId}
            executionInfoId={executionInfoId}
            organizationId={organizationId}
            sectionId={sectionId}
        />
    );
}
