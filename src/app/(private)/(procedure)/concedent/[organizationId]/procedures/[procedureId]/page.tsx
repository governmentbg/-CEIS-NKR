import { notFound } from "next/navigation";

import {
    buildEntityPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import {
    enrichMigratedProcedureBasicDataAction,
    getProcedureBasicData,
    JointConcessionNotice,
    ProcedureAmendmentMergeNotice,
    ProcedureBasicDataForm,
    ProcedurePageShell,
    updateDraftBasicDataAction,
} from "@/modules/procedures";

// The procedure is loaded by the detail layout too; `getProcedureBasicData` is
// memoized per request, so this resolves the same row rather than a second read.
export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ procedureId: string }>;
}>) {
    const { procedureId } = await params;
    const procedure = await getProcedureBasicData(procedureId);

    return buildEntityPageMetadata(
        procedure?.publicationNumber,
        str.procedures.detail.title,
    );
}

// `fromPublishedAmendment` is set by the redirect that follows publishing an
// amendment of this procedure. It only opens an informational dialog on the page.
export default async function ProcedureBasicDataPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
    searchParams: Promise<{ fromPublishedAmendment?: string }>;
}>) {
    const [{ procedureId }, { fromPublishedAmendment }] = await Promise.all([
        params,
        searchParams,
    ]);

    const [procedure, t] = await Promise.all([
        getProcedureBasicData(procedureId),
        getTranslator(),
    ]);

    if (!procedure) {
        notFound();
    }

    return (
        <ProcedurePageShell title={str.procedures.basicData.title}>
            {fromPublishedAmendment === "1" && (
                <ProcedureAmendmentMergeNotice />
            )}
            {procedure.jointConcedents.length > 0 && (
                <JointConcessionNotice
                    jointConcedentNames={procedure.jointConcedents.map(
                        (row) => row.concedentName,
                    )}
                />
            )}
            <p className="text-sm text-muted-foreground">
                {t(str.procedures.basicData.subtitle)}
            </p>
            {/* Keyed by id so the form re-seeds only when navigating to a
                different procedure — never on its own autosaves, which would
                otherwise remount and discard in-progress edits — and by the
                enrichment state, so a saved enrichment re-seeds it read-only
                from the stored values. */}
            <ProcedureBasicDataForm
                action={updateDraftBasicDataAction}
                enrichAction={enrichMigratedProcedureBasicDataAction}
                key={`${procedure.id}-${procedure.isAwaitingEnrichment}`}
                procedure={procedure}
            />
        </ProcedurePageShell>
    );
}
