import { notFound } from "next/navigation";
import type { Keyword } from "@/building-blocks/application/localization";
import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    type ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import {
    ConcessionPageShell,
    ConcessionPublicationOverview,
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

function formsPageTitle(concession: {
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
}): Keyword {
    if (concession.origin === ConcessionOrigin.Annex4Exception) {
        return str.concessions.detail.steps.formsAndNoticesTitle;
    }

    return isLotFormConcessionLaw(concession.law)
        ? str.concessions.detail.steps.formsTitle
        : str.concessions.detail.steps.publicationFormTitle;
}

export default async function ConcessionPublicationFormPage({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    const concession = await getConcessionDetail(concessionId);

    if (!concession) {
        notFound();
    }

    return (
        <ConcessionPageShell title={formsPageTitle(concession)}>
            <ConcessionPublicationOverview
                concessionId={concessionId}
                organizationId={organizationId}
            />
        </ConcessionPageShell>
    );
}
