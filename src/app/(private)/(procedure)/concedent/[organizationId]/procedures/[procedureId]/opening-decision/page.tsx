import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    getAuthorizedProcedureOpeningAct,
    getProcedureAmendmentView,
    OpeningDecisionPage,
    procedureAuthorizationService,
    RepeatOpeningTerminationDecisionPage,
} from "@/modules/procedures";

export async function generateMetadata({
    params,
}: Readonly<{
    params: Promise<{ procedureId: string }>;
}>) {
    const { procedureId } = await params;
    const [, openingAct] = await Promise.all([
        procedureAuthorizationService.canManageProcedure(procedureId),
        getAuthorizedProcedureOpeningAct(procedureId),
    ]);

    return buildPageMetadata(
        openingAct?.kind === "repeatTerminationDecision"
            ? str.procedures.detail.steps.repeatOpeningDecisionTitle
            : str.procedures.detail.steps.openingDecisionTitle,
    );
}

export default async function ProcedureOpeningDecisionRoute({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    const [, amendmentView, openingAct] = await Promise.all([
        procedureAuthorizationService.canManageProcedure(procedureId),
        getProcedureAmendmentView(procedureId),
        getAuthorizedProcedureOpeningAct(procedureId),
    ]);

    // A repeat has no opening decision of its own: it was opened by the
    // decision that terminated its predecessor, shown here read-only (ADR 0039).
    if (openingAct?.kind === "repeatTerminationDecision") {
        return (
            <RepeatOpeningTerminationDecisionPage
                organizationId={organizationId}
                sourceProcedureId={openingAct.sourceProcedureId}
            />
        );
    }

    // An amendment has no opening decision of its own, but showing the
    // original's under the amendment's own URL keeps the user inside the
    // amendment workspace instead of navigating them out of it.
    const openingDecisionProcedureId =
        amendmentView.kind === "amendment"
            ? amendmentView.originalProcedureId
            : procedureId;

    return (
        <OpeningDecisionPage
            organizationId={organizationId}
            procedureId={openingDecisionProcedureId}
        />
    );
}
