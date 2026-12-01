import "server-only";

import type { PublicationFormOption } from "../../../../domain";
import { vendoredCodelists } from "./generated/codelists.generated";

export function loadCodelistOptions(
    sdkVersion: string,
    codeListId: string,
): readonly PublicationFormOption[] | null {
    const raw = vendoredCodelists[sdkVersion]?.[codeListId];

    if (!raw) {
        return null;
    }

    return raw.map((code) => ({
        value: code.value,
        label: {
            en: code.en || code.bg || code.value,
            bg: code.bg || code.en || code.value,
        },
    }));
}
