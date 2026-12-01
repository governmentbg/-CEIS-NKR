export const publicationFormLabelKeywordPrefix = "str_publication_form_";

export type PublicationFormLabelKeyword = `str_publication_form_${string}`;

export function publicationFormLabelKeyword(
    id: string,
): PublicationFormLabelKeyword {
    return `${publicationFormLabelKeywordPrefix}${id}`;
}
