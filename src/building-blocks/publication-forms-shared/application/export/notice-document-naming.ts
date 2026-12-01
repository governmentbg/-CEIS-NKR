import type {
    Keyword,
    TranslationValues,
    Translator,
} from "../../../application/localization";
import type { CultureType } from "../../../domain/culture-type";

export interface NoticeDocumentNaming {
    // The form's title, as the owning module names it — a corrigendum and the
    // notice it corrects share a form key and must not share a title.
    readonly titleKeyword: Keyword;
    // Interpolated into the title's placeholders, for a form named by a value
    // of its own — a yearly report is named by its year.
    readonly titleValues?: TranslationValues;
    // The file name follows the title unless the owning module names the file
    // apart from it, for a title carrying free text too long for a file name.
    readonly fileNameKeyword?: Keyword;
    readonly fileNameValues?: TranslationValues;
}

// The notice is a Bulgarian legal artifact and a stored document has exactly one
// locale, so the export never follows the reader's interface language.
export const noticeDocumentLocale: CultureType = "bg";

export const noticeDocumentContentType = "application/pdf";

// Control characters are stripped alongside the path separators and reserved
// characters: the file name reaches a Content-Disposition header, where a CR or
// LF would end the header rather than travel inside it.
const unsafeFileNameCharacters = /[\\/:*?"<>|]|\p{Cc}/gu;

// A title left empty by that stripping would otherwise name the file ".pdf".
// Written in the document's own locale, the only one it is exported in.
const fallbackFileNameBase = "Обявление";

export function toNoticeDocumentFileName(title: string): string {
    const base = title
        .replaceAll(unsafeFileNameCharacters, " ")
        .replaceAll(/\s+/g, " ")
        .trim();

    return `${base || fallbackFileNameBase}.pdf`;
}

export function toNoticeDocumentNames(
    translate: Translator,
    naming: NoticeDocumentNaming,
): { readonly title: string; readonly fileName: string } {
    const title = translate(naming.titleKeyword, naming.titleValues);
    const fileNameTitle = naming.fileNameKeyword
        ? translate(naming.fileNameKeyword, naming.fileNameValues)
        : title;

    return { title, fileName: toNoticeDocumentFileName(fileNameTitle) };
}
