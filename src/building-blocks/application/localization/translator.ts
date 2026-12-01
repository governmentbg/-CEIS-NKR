import type { CultureType } from "../../domain/culture-type";
import { loadLanguageCatalogue } from "./language-catalogue";
import { getRequestLocale } from "./localization-service";
import { createTranslator, type Translator } from "./translator-core";

export type { Translator } from "./translator-core";

export async function getTranslator(locale?: CultureType): Promise<Translator> {
    const activeLocale = locale ?? (await getRequestLocale());
    const languageCatalogue = await loadLanguageCatalogue(activeLocale);

    return createTranslator(languageCatalogue);
}
