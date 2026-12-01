import { readFileSync } from "node:fs";
import path from "node:path";
import {
    type RenderOptions,
    type RenderResult,
    render,
} from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import { LocalizationProvider } from "@/building-blocks/application/localization-client";
import { defaultCulture } from "@/building-blocks/domain/culture-type";

type LanguageCatalogue = React.ComponentProps<
    typeof LocalizationProvider
>["languageCatalogue"];

// The shipped catalogue rather than a stub, so a test renders the same text a
// user sees and a missing keyword fails here instead of in production.
const languageCatalogue = JSON.parse(
    readFileSync(
        path.join(
            process.cwd(),
            "public",
            "languages",
            `${defaultCulture}.json`,
        ),
        "utf8",
    ),
) as LanguageCatalogue;

function LocalizationWrapper({ children }: { readonly children: ReactNode }) {
    return (
        <LocalizationProvider
            languageCatalogue={languageCatalogue}
            locale={defaultCulture}
        >
            {children}
        </LocalizationProvider>
    );
}

export function renderWithLocalization(
    ui: ReactElement,
    options?: Omit<RenderOptions, "wrapper">,
): RenderResult {
    return render(ui, { wrapper: LocalizationWrapper, ...options });
}
