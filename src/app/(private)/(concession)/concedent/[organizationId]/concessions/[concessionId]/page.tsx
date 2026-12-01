import { notFound } from "next/navigation";

import {
    buildEntityPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import {
    isLotFormConcessionLaw,
    isSpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import {
    ConcessionAmendmentMergeNotice,
    ConcessionBasicDataForm,
    ConcessionJointConcessionNotice,
    ConcessionPageShell,
    concessionAuthorizationService,
    enrichMigratedConcessionBasicDataAction,
    enrichMigratedSpecialLawConcessionBasicDataAction,
    getConcessionBasicData,
    getConcessionDetail,
    SpecialLawConcessionBasicDataForm,
    updateConcessionBasicDataAction,
    updateSpecialLawConcessionBasicDataAction,
} from "@/modules/concessions";

// The concession is loaded by the detail layout too; `getConcessionDetail` is
// memoized per request, so this resolves the same row rather than a second read.
export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ concessionId: string }>;
}>) {
    const { concessionId } = await params;
    const concession = await getConcessionDetail(concessionId);

    return buildEntityPageMetadata(
        concession?.publicationNumber,
        str.concessions.detail.title,
    );
}

// `fromPublishedAmendment` is set by the redirect that follows publishing an
// amendment of this concession, and only opens an informational dialog on the
// page.
export default async function ConcessionBasicDataPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string; concessionId: string }>;
    searchParams: Promise<{ fromPublishedAmendment?: string }>;
}>) {
    const [{ concessionId }, { fromPublishedAmendment }] = await Promise.all([
        params,
        searchParams,
    ]);

    await concessionAuthorizationService.canManageConcession(concessionId);

    const [concession, t] = await Promise.all([
        getConcessionBasicData(concessionId),
        getTranslator(),
    ]);

    if (!concession) {
        notFound();
    }

    const isLotFormConcession = isLotFormConcessionLaw(concession.law);

    return (
        <ConcessionPageShell title={str.concessions.basicData.title}>
            {fromPublishedAmendment === "1" && (
                <ConcessionAmendmentMergeNotice
                    isEnrichmentWorkingCopy={
                        concession.isEnrichedThroughWorkingCopy
                    }
                    isLotFormConcession={isLotFormConcession}
                />
            )}
            {concession.jointConcedents.length > 0 && (
                <ConcessionJointConcessionNotice
                    jointConcedentNames={concession.jointConcedents.map(
                        (row) => row.concedentName,
                    )}
                />
            )}
            <p className="text-sm text-muted-foreground">
                {t(
                    isLotFormConcession
                        ? str.concessions.basicData.lotFormSubtitle
                        : str.concessions.basicData.subtitle,
                )}
            </p>
            {/* Keyed by id so the form re-seeds only when navigating to a
                different concession — never on its own autosaves, which would
                otherwise remount and discard in-progress edits — and by the
                enrichment state, so a saved enrichment re-seeds it read-only
                from the stored values. */}
            {isSpecialConcessionLaw(concession.law) ? (
                <SpecialLawConcessionBasicDataForm
                    action={updateSpecialLawConcessionBasicDataAction}
                    concession={concession}
                    enrichAction={
                        enrichMigratedSpecialLawConcessionBasicDataAction
                    }
                    key={`${concession.id}-${concession.isAwaitingEnrichment}`}
                />
            ) : (
                <ConcessionBasicDataForm
                    action={updateConcessionBasicDataAction}
                    concession={concession}
                    enrichAction={enrichMigratedConcessionBasicDataAction}
                    key={`${concession.id}-${concession.isAwaitingEnrichment}`}
                />
            )}
        </ConcessionPageShell>
    );
}
