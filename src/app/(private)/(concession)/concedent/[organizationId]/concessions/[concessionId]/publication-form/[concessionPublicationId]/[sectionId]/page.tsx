import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    ConcessionPublicationSectionPage,
    concessionAuthorizationService,
    concessionFormsStepKeyword,
    getConcessionDetail,
} from "@/modules/concessions";

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ concessionId: string }>;
}>) {
    const { concessionId } = await params;
    const concession = await getConcessionDetail(concessionId);

    return buildPageMetadata(
        concession
            ? concessionFormsStepKeyword(concession.law, concession.origin)
            : str.concessions.detail.nav.publicationForm,
    );
}

export default async function ConcessionPublicationSectionRoute({
    params,
}: Readonly<{
    params: Promise<{
        organizationId: string;
        concessionId: string;
        concessionPublicationId: string;
        sectionId: string;
    }>;
}>) {
    const { organizationId, concessionId, concessionPublicationId, sectionId } =
        await params;

    // Authorizes the concession the URL nests the notice under; whether the
    // notice is addressable from it — its own, or its original's history read
    // through the amendment self-relation — is the publication view's decision,
    // and the page renders nothing when the view reports no publication.
    await concessionAuthorizationService.canManageConcession(concessionId);

    return (
        <ConcessionPublicationSectionPage
            concessionId={concessionId}
            concessionPublicationId={concessionPublicationId}
            organizationId={organizationId}
            sectionId={sectionId}
        />
    );
}
