import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionTerminationInfoPage,
    concessionAuthorizationService,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.terminationInfo.title);
}

export default async function ConcessionTerminationInfoRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    await concessionAuthorizationService.canManageConcession(concessionId);

    return (
        <ConcessionTerminationInfoPage
            concessionId={concessionId}
            organizationId={organizationId}
        />
    );
}
