export const PublicContentItemType = {
    ExternalLink: "external_link",
    InternalFolderLink: "internal_folder_link",
    InternalFileLink: "internal_file_link",
    Page: "page",
    ReferencePage: "reference_page",
} as const;

export type PublicContentItemType =
    (typeof PublicContentItemType)[keyof typeof PublicContentItemType];

// Reference behaves identically to Page: both are backed by a ContentPage row
// via the same pageId column, differing only in which list section and
// localized labels they surface through.
export type PageBackedPublicContentItemType =
    | typeof PublicContentItemType.Page
    | typeof PublicContentItemType.ReferencePage;

export function isPageBackedPublicContentItemType(
    value: PublicContentItemType,
): value is PageBackedPublicContentItemType {
    return (
        value === PublicContentItemType.Page ||
        value === PublicContentItemType.ReferencePage
    );
}
