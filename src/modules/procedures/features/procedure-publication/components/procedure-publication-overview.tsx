import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";
import { getProcedurePublicationList } from "../application/get-procedure-publication-list/get-procedure-publication-list";
import { CreateProcedureCorrigendumButton } from "./create-procedure-corrigendum-button";
import { ProcedurePublicationCard } from "./procedure-publication-card";
import { ProcedureWithoutPublication } from "./procedure-without-publication";

export async function ProcedurePublicationOverview({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [t, result] = await Promise.all([
        getTranslator(),
        getProcedurePublicationList(procedureId),
    ]);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const {
        procedure,
        isAmendment,
        publications,
        openingNoticeAvailability,
        canCreatePublication,
        canCreateCorrigendum,
    } = result.value;
    const basePath = `/concedent/${organizationId}/procedures/${procedureId}/publication-form`;

    if (publications.length > 0) {
        return (
            <div className="flex flex-col gap-4">
                {publications.map((publication) => (
                    <ProcedurePublicationCard
                        correctedPublicationPublishedAt={
                            publication.correctedPublicationPublishedAt
                        }
                        formTitleKeyword={publication.formTitleKeyword}
                        hasConsolidatedVersion={
                            publication.hasConsolidatedVersion
                        }
                        hasDocument={publication.hasDocument}
                        href={
                            publication.firstSectionId === null
                                ? null
                                : `${basePath}/${publication.procedurePublicationId}/${publication.firstSectionId}`
                        }
                        isDeletable={publication.isDeletable}
                        isMigrated={publication.isMigrated}
                        key={publication.procedurePublicationId}
                        procedureId={procedure.id}
                        procedurePublicationId={
                            publication.procedurePublicationId
                        }
                        publicationNumber={publication.publicationNumber}
                        publishedAt={publication.publishedAt}
                        stateGazetteIssue={publication.stateGazetteIssue}
                        status={publication.status}
                        statusKeyword={
                            publication.status === null
                                ? null
                                : publicationFormStatusKeyword(
                                      publication.status,
                                  )
                        }
                    />
                ))}
                {canCreateCorrigendum && (
                    <CreateProcedureCorrigendumButton
                        organizationId={organizationId}
                        procedureId={procedure.id}
                    />
                )}
            </div>
        );
    }

    // No publications yet. An amendment never mints its own concession notice, so
    // the create affordance is withheld. A migrated above-threshold original has
    // no notice here at all, its TED notice having stayed in the previous
    // registry, and its amendment corrects that legacy notice instead.
    if (isAmendment && canCreateCorrigendum) {
        return (
            <CreateProcedureCorrigendumButton
                organizationId={organizationId}
                procedureId={procedure.id}
            />
        );
    }

    if (isAmendment) {
        return (
            <div className="rounded-lg border border-border p-6">
                <p className="text-muted-foreground text-sm">
                    {t(str.procedures.detail.comingSoon)}
                </p>
            </div>
        );
    }

    // The routing has two forms and no answer yet only for a mixed subject, so
    // the affordance is the same button carrying the dialog that asks which of
    // the two the procedure opens on. A subject still unanswered above the
    // threshold keeps the single click: the create refuses it and says why.
    return (
        <ProcedureWithoutPublication
            canCreatePublication={canCreatePublication}
            candidateFormKeys={
                openingNoticeAvailability.kind === "requiresRegimeChoice"
                    ? openingNoticeAvailability.candidateFormKeys
                    : []
            }
            isMigrated={procedure.isMigrated}
            organizationId={organizationId}
            procedureId={procedure.id}
        />
    );
}
