import { defaultCulture } from "../../domain/culture-type";
import { isProductionEnvironment } from "../../infrastructure/environment";
import { type Keyword, translationKeys } from "./keywords";

export type LanguageCatalogue = Record<Keyword, string>;

type LanguageCatalogueCacheEntry = {
    expiresAt: number;
    languageCatalogue: Promise<LanguageCatalogueLoadResult>;
};

type LanguageCatalogueLoadResult = {
    cacheTtlMilliseconds: number | null;
    languageCatalogue: LanguageCatalogue;
};

const fallbackCacheTtlMilliseconds = 300_000;
const languageCatalogueCache = new Map<string, LanguageCatalogueCacheEntry>();

function getLanguageCataloguePath(locale: string): string {
    return `/languages/${encodeURIComponent(locale)}.json`;
}

function createEmptyLanguageCatalogue(): LanguageCatalogue {
    return Object.fromEntries(
        translationKeys.map((key) => [key, key]),
    ) as LanguageCatalogue;
}

async function fetchLanguageCatalogue(
    locale: string,
): Promise<LanguageCatalogue | null> {
    const response = await fetch(
        new URL(getLanguageCataloguePath(locale), process.env.APP_BASE_URL),
        {
            cache: "no-store",
        },
    );

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(
            `Failed to load ${locale} language catalogue: ${response.status} ${response.statusText}`,
        );
    }

    return response.json() as Promise<LanguageCatalogue>;
}

async function resolveLanguageCatalogue(
    locale: string,
): Promise<LanguageCatalogueLoadResult> {
    const languageCatalogue = await fetchLanguageCatalogue(locale).catch(
        () => null,
    );

    if (languageCatalogue) {
        return {
            // Catalogues are static assets in a built app, so they are cached for
            // the process lifetime. In development they are edited by hand and
            // must be re-read so the change shows without a server restart.
            cacheTtlMilliseconds: isProductionEnvironment() ? null : 0,
            languageCatalogue,
        };
    }

    if (locale !== defaultCulture) {
        const defaultLanguageCatalogue =
            await getCachedLanguageCatalogue(defaultCulture);

        return {
            cacheTtlMilliseconds: fallbackCacheTtlMilliseconds,
            languageCatalogue: defaultLanguageCatalogue,
        };
    }

    return {
        cacheTtlMilliseconds: fallbackCacheTtlMilliseconds,
        languageCatalogue: createEmptyLanguageCatalogue(),
    };
}

function getCacheExpiresAt(cacheTtlMilliseconds: number | null): number {
    if (cacheTtlMilliseconds === null) {
        return Number.POSITIVE_INFINITY;
    }

    return Date.now() + cacheTtlMilliseconds;
}

async function getCachedLanguageCatalogue(
    locale: string,
): Promise<LanguageCatalogue> {
    const cachedLanguageCatalogue = languageCatalogueCache.get(locale);

    if (
        cachedLanguageCatalogue &&
        cachedLanguageCatalogue.expiresAt > Date.now()
    ) {
        const loadResult = await cachedLanguageCatalogue.languageCatalogue;

        return loadResult.languageCatalogue;
    }

    languageCatalogueCache.delete(locale);

    const languageCatalogue: LanguageCatalogueCacheEntry = {
        expiresAt: Date.now() + fallbackCacheTtlMilliseconds,
        languageCatalogue: resolveLanguageCatalogue(locale)
            .catch(
                (): LanguageCatalogueLoadResult => ({
                    cacheTtlMilliseconds: fallbackCacheTtlMilliseconds,
                    languageCatalogue: createEmptyLanguageCatalogue(),
                }),
            )
            .then((loadResult) => {
                languageCatalogue.expiresAt = getCacheExpiresAt(
                    loadResult.cacheTtlMilliseconds,
                );

                return loadResult;
            }),
    };

    languageCatalogueCache.set(locale, languageCatalogue);

    const loadResult = await languageCatalogue.languageCatalogue;

    return loadResult.languageCatalogue;
}

export async function loadLanguageCatalogue(
    locale: string,
): Promise<LanguageCatalogue> {
    return await getCachedLanguageCatalogue(locale);
}
