import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionSubcontractingPage,
    concessionAuthorizationService,
    getConcessionAmendmentView,
} from "@/modules/concessions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.detail.steps.subcontractorsTitle);
}

export default async function ConcessionSubcontractorsRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    const [, amendmentView] = await Promise.all([
        concessionAuthorizationService.canManageConcession(concessionId),
        getConcessionAmendmentView(concessionId),
    ]);

    // Never shown on an amendment: subcontracting data carries no lifecycle of
    // its own and is never copied into or merged back from an amendment
    // (docs/adr/0025-concession-subcontractors.md). A 404 is the literal match
    // for "must not appear at all in amendment views" — a redirect would still
    // confirm the route exists.
    if (amendmentView.kind === "amendment") {
        notFound();
    }

    return (
        <ConcessionSubcontractingPage
            concessionId={concessionId}
            organizationId={organizationId}
        />
    );
}
