import { notFound, redirect } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionManagementPage,
    concessionAuthorizationService,
    getConcessionAmendmentView,
    getConcessionDetail,
    resolveConcessionManagementEntry,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.detail.steps.managementTitle);
}

export default async function ConcessionManagementRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    const [, concession, amendmentView] = await Promise.all([
        concessionAuthorizationService.canManageConcession(concessionId),
        getConcessionDetail(concessionId),
        getConcessionAmendmentView(concessionId),
    ]);

    if (!concession) {
        notFound();
    }

    const basePath = `/concedent/${organizationId}/concessions/${concessionId}`;
    const entry = resolveConcessionManagementEntry({
        status: concession.status,
        isAmendment: amendmentView.kind === "amendment",
    });

    if (entry !== "management") {
        redirect(`${basePath}/publication`);
    }

    return (
        <ConcessionManagementPage
            concessionId={concessionId}
            organizationId={organizationId}
        />
    );
}
