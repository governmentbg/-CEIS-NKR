export type { Keyword } from "./keywords";
export { str } from "./keywords";
export { loadLanguageCatalogue } from "./language-catalogue";
export {
    getRequestLocale,
    setLanguageCookie as setRequestLanguage,
    supportedLocales,
} from "./localization-service";
export {
    buildEntityPageMetadata,
    buildPageMetadata,
} from "./page-metadata";
export type { Translator } from "./translator";
export { getTranslator } from "./translator";
export type { TranslationValues } from "./translator-core";
export { translateErrorMessageKeyword } from "./translator-core";
