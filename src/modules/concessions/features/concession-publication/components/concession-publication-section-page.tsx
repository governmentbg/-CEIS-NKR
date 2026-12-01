import { notFound } from "next/navigation";

import {
    getTranslator,
    type Keyword,
} from "@/building-blocks/application/localization";
import {
    isInternalOnlyPublicationFormKey,
    isSectionVisibleForAnswers,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";
import { ConcessionPageShell } from "../../concession";
import { getConcessionPublicationView } from "../application/get-concession-publication/get-concession-publication";
import { ConcessionPublicationSectionEditor } from "./concession-publication-section-editor";

export async function ConcessionPublicationSectionPage({
    concessionId,
    concessionPublicationId,
    organizationId,
    sectionId,
}: {
    readonly concessionId: string;
    readonly concessionPublicationId: string;
    readonly organizationId: string;
    readonly sectionId: string;
}) {
    const [result, t] = await Promise.all([
        getConcessionPublicationView(concessionId, concessionPublicationId),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.concession.concedentOrganizationId !== organizationId ||
        !result.value.publication
    ) {
        notFound();
    }

    const publication = result.value.publication;
    const rootInstancePath = "0";
    const section = publication.model.schema.sections.find(
        (candidate) => candidate.id === sectionId,
    );

    // An unknown section and one whose visibility predicate the current answers
    // do not satisfy are both absent: the navigation only ever offers visible
    // sections, so either means a URL that no longer addresses anything.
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
        <ConcessionPageShell
            titleText={withPointNumber(
                t(section.label as Keyword),
                section.pointNumber,
            )}
        >
            <ConcessionPublicationSectionEditor
                concessionPublicationId={concessionPublicationId}
                key={`${concessionPublicationId}:${sectionId}`}
                model={publication.model}
                publicationNumber={publication.publicationNumber}
                sectionBasePath={`/concedent/${organizationId}/concessions/${concessionId}/publication-form/${concessionPublicationId}`}
                sectionId={sectionId}
                status={publication.status}
                statusKeyword={publicationFormStatusKeyword(
                    publication.status,
                    {
                        isInternalOnly: isInternalOnlyPublicationFormKey(
                            publication.formKey,
                        ),
                    },
                )}
            />
        </ConcessionPageShell>
    );
}
