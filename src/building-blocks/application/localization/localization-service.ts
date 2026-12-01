import { cookies } from "next/headers";
import {
    type CultureType,
    cultureTypes,
    defaultCulture,
} from "../../domain/culture-type";
import { languageCookieName, languageCookieOptions } from "./language-cookie";

export const supportedLocales = cultureTypes;

const supportedLocaleSet = new Set<string>(cultureTypes);

export function parseLocale(
    value: string | null | undefined,
): CultureType | null {
    if (!value) {
        return null;
    }

    const normalizedValue = value.toLowerCase();
    const baseLocale = normalizedValue.split("-")[0];

    if (supportedLocaleSet.has(normalizedValue)) {
        return normalizedValue as CultureType;
    }

    if (supportedLocaleSet.has(baseLocale)) {
        return baseLocale as CultureType;
    }

    return null;
}

export function parseAcceptLanguage(
    acceptLanguage: string | null | undefined,
): CultureType | null {
    if (!acceptLanguage) {
        return null;
    }

    for (const language of acceptLanguage.split(",")) {
        const locale = parseLocale(language.trim().split(";")[0]);

        if (locale) {
            return locale;
        }
    }

    return null;
}

export async function getRequestLocale(): Promise<CultureType> {
    const cookieStore = await cookies();
    const cookieLocale = parseLocale(
        cookieStore.get(languageCookieName)?.value,
    );

    if (cookieLocale) {
        return cookieLocale;
    }

    return defaultCulture;
}

export async function setLanguageCookie(language: CultureType): Promise<void> {
    const cookieStore = await cookies();

    cookieStore.set(languageCookieName, language, languageCookieOptions);
}
