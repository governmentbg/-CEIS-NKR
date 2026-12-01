export interface PublicationFormPage {
    readonly id: string;
    readonly sectionId: string;
    readonly titleKey?: string;
    // The descendant sections of `sectionId` that render as tabs, in order.
    // Absent or empty ⇒ the renderer's implicit rule applies (tabs when the
    // page's section has more than one visible child section), which is what
    // the derived eForms layout relies on.
    readonly tabSectionIds?: readonly string[];
}

export interface PublicationFormPageLayout {
    readonly formKey: string;
    readonly pages: readonly PublicationFormPage[];
}
