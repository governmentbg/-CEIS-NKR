import {
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    type PublicationFormSection,
    type PublicationFormVisualModel,
    selectVisibleRootSections,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";

export interface ConcessionExecutionInfoNavItem {
    readonly href: string;
    readonly label: string;
}

// The page title the layout names for a section is written for navigation and
// shorter than the section's own heading; a section the layout leaves untitled
// is listed under its heading.
function pageLabel(
    model: PublicationFormVisualModel,
    section: PublicationFormSection,
    t: Translator,
): string {
    const titleKey = model.pageLayout.pages.find(
        (page) => page.sectionId === section.id,
    )?.titleKey;

    return titleKey
        ? t(titleKey as Keyword)
        : withPointNumber(t(section.label as Keyword), section.pointNumber);
}

// Every page the report currently shows, in form order, with the publishing
// step last, so the navigation offers every stop of the form.
export function buildConcessionExecutionInfoNavItems(
    model: PublicationFormVisualModel,
    basePath: string,
    t: Translator,
): readonly ConcessionExecutionInfoNavItem[] {
    const pages = selectVisibleRootSections(model.schema, model.answers).map(
        (section) => ({
            href: `${basePath}/${section.id}`,
            label: pageLabel(model, section, t),
        }),
    );

    return [
        ...pages,
        {
            href: `${basePath}/publication`,
            label: t(str.concessions.executionInfo.publication.title),
        },
    ];
}
