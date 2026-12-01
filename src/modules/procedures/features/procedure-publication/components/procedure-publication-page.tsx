import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";
import { getProcedurePublicationView } from "../application/get-procedure-publication";
import { ProcedureWithoutPublication } from "./procedure-without-publication";
import { PublicationFormEditor } from "./publication-form-editor";

export async function ProcedurePublicationPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [t, result] = await Promise.all([
        getTranslator(),
        getProcedurePublicationView(procedureId),
    ]);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const view = result.value;

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-semibold text-2xl text-foreground">
                    {view.procedure.concessionName}
                </h1>
                <p className="text-lg text-muted-foreground">
                    {t(str.procedures.publication.title)}
                </p>
            </div>
            {view.publication ? (
                <PublicationFormEditor
                    procedurePublicationId={
                        view.publication.procedurePublicationId
                    }
                    status={view.publication.status}
                    statusKeyword={publicationFormStatusKeyword(
                        view.publication.status,
                    )}
                    model={view.publication.model}
                />
            ) : (
                <ProcedureWithoutPublication
                    canCreatePublication={view.canCreatePublication}
                    candidateFormKeys={
                        view.openingNoticeAvailability.kind ===
                        "requiresRegimeChoice"
                            ? view.openingNoticeAvailability.candidateFormKeys
                            : []
                    }
                    isMigrated={view.procedure.isMigrated}
                    organizationId={organizationId}
                    procedureId={view.procedure.id}
                />
            )}
        </div>
    );
}
