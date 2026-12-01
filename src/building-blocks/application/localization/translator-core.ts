import type { Keyword } from "./keywords";
import type { LanguageCatalogue } from "./language-catalogue";

export type TranslationValues = Record<
    string,
    boolean | number | string | null | undefined
>;

export type Translator = (key: Keyword, values?: TranslationValues) => string;

const placeholderPattern = /\{\{([A-Za-z0-9_]+)\}\}/g;

export function createTranslator(
    languageCatalogue: LanguageCatalogue,
): Translator {
    return (key, values) =>
        interpolateTranslation(languageCatalogue[key] ?? key, values);
}

// A domain failure encodes optional placeholders into its keyword as
// "keyword|name:value|name:value", so the message can carry values the domain
// knows and the catalogue does not. Lives here rather than with the form error
// service so server components can resolve the same keywords without crossing
// into client code.
export function translateErrorMessageKeyword(
    messageKeyword: string,
    t: Translator,
): string {
    const [keyword = messageKeyword, ...placeholders] =
        messageKeyword.split("|");
    const values: TranslationValues = {};

    for (const placeholder of placeholders) {
        const valueSeparatorIndex = placeholder.indexOf(":");

        if (valueSeparatorIndex > 0) {
            values[placeholder.slice(0, valueSeparatorIndex)] =
                placeholder.slice(valueSeparatorIndex + 1);
        }
    }

    return Object.keys(values).length > 0
        ? t(keyword as Keyword, values)
        : t(keyword as Keyword);
}

function interpolateTranslation(
    translation: string,
    values?: TranslationValues,
): string {
    if (!values) {
        return translation;
    }

    return translation.replaceAll(
        placeholderPattern,
        (placeholder, key: string) => {
            const value = values[key];

            return value === undefined || value === null
                ? placeholder
                : String(value);
        },
    );
}
