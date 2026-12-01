import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionSubcontractingContractFormPage,
    concessionAuthorizationService,
    getConcessionAmendmentView,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(
        str.concessions.subcontracting.contractForm.newTitle,
    );
}

export default async function ConcessionSubcontractingContractNewRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    const [, amendmentView] = await Promise.all([
        concessionAuthorizationService.canManageConcession(concessionId),
        getConcessionAmendmentView(concessionId),
    ]);

    if (amendmentView.kind === "amendment") {
        notFound();
    }

    return (
        <ConcessionSubcontractingContractFormPage
            concessionId={concessionId}
            contractId={null}
            organizationId={organizationId}
        />
    );
}
