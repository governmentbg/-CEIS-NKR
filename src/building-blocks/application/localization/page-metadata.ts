import "server-only";

import type { Metadata } from "next";

import type { Keyword } from "./keywords";
import { getTranslator } from "./translator";

// The root layout carries a `%s — {product}` title template, so a page supplies
// only its own part and never repeats the product name here.
export async function buildPageMetadata(
    titleKeyword: Keyword,
): Promise<Metadata> {
    const t = await getTranslator();

    return { title: t(titleKeyword) };
}

// For a page whose title is entity data rather than a keyword — a news article,
// a concession's publication number. `fallbackKeyword` names the page when the
// entity has no distinguishing value of its own yet, which is the common case
// for a draft that has not been published and so carries no number.
export async function buildEntityPageMetadata(
    title: string | null | undefined,
    fallbackKeyword: Keyword,
): Promise<Metadata> {
    if (title) {
        return { title };
    }

    const t = await getTranslator();

    return { title: t(fallbackKeyword) };
}
