"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";

import type { CultureType } from "../../domain/culture-type";
import type { LanguageCatalogue } from "./language-catalogue";
import { createTranslator, type Translator } from "./translator-core";

type LocalizationContextValue = {
    locale: CultureType;
    translator: Translator;
};

const LocalizationContext = createContext<LocalizationContextValue | null>(
    null,
);

export function LocalizationProvider({
    children,
    languageCatalogue,
    locale,
}: {
    readonly children: ReactNode;
    readonly languageCatalogue: LanguageCatalogue;
    readonly locale: CultureType;
}) {
    const contextValue = useMemo(
        () => ({
            locale,
            translator: createTranslator(languageCatalogue),
        }),
        [languageCatalogue, locale],
    );

    return (
        <LocalizationContext.Provider value={contextValue}>
            {children}
        </LocalizationContext.Provider>
    );
}

function useLocalizationContext(): LocalizationContextValue {
    const contextValue = useContext(LocalizationContext);

    if (!contextValue) {
        throw new Error(
            "Localization hooks must be used inside LocalizationProvider.",
        );
    }

    return contextValue;
}

export function useTranslator(): Translator {
    return useLocalizationContext().translator;
}

export function useLocale(): CultureType {
    return useLocalizationContext().locale;
}
