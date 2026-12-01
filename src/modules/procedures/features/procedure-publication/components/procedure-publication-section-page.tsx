import { notFound } from "next/navigation";

import {
    getTranslator,
    type Keyword,
} from "@/building-blocks/application/localization";
import {
    isSectionVisibleForAnswers,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";
import { ProcedurePageShell } from "../../procedure";
import { getProcedurePublicationView } from "../application/get-procedure-publication";
import { ProcedurePublicationSectionEditor } from "./procedure-publication-section-editor";

export async function ProcedurePublicationSectionPage({
    organizationId,
    procedureId,
    procedurePublicationId,
    sectionId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly procedurePublicationId: string;
    readonly sectionId: string;
}) {
    const [result, t] = await Promise.all([
        getProcedurePublicationView(procedureId, procedurePublicationId),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId ||
        result.value.publication?.procedurePublicationId !==
            procedurePublicationId
    ) {
        notFound();
    }

    const publication = result.value.publication;
    const rootInstancePath = "0";
    const section = publication.model.schema.sections.find(
        (candidate) => candidate.id === sectionId,
    );

    if (
        !section ||
        !isSectionVisibleForAnswers(
            section,
            publication.model.answers,
            rootInstancePath,
        )
    ) {
        notFound();
    }

    return (
        <ProcedurePageShell
            titleText={withPointNumber(
                t(section.label as Keyword),
                section.pointNumber,
            )}
        >
            <ProcedurePublicationSectionEditor
                key={`${procedurePublicationId}:${sectionId}`}
                model={publication.model}
                publicationNumber={publication.publicationNumber}
                procedurePublicationId={procedurePublicationId}
                sectionBasePath={`/concedent/${organizationId}/procedures/${procedureId}/publication-form/${procedurePublicationId}`}
                sectionId={sectionId}
                status={publication.status}
                statusKeyword={publicationFormStatusKeyword(publication.status)}
            />
        </ProcedurePageShell>
    );
}
