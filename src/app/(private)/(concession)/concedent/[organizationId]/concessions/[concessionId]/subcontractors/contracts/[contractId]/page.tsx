import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import {
    ConcessionSubcontractingContractFormPage,
    concessionAuthorizationService,
    getConcessionAmendmentView,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(
        str.concessions.subcontracting.contractForm.editTitle,
    );
}

export default async function ConcessionSubcontractingContractEditRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        concessionId: string;
        contractId: string;
    }>;
}>) {
    const { organizationId, concessionId, contractId } = await params;

    if (!uuIdSchema.safeParse(contractId).success) {
        notFound();
    }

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
            contractId={contractId}
            organizationId={organizationId}
        />
    );
}
