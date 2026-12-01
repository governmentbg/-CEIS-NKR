import type { Keyword } from "@/building-blocks/application/localization-client";

type DecisionGenerateAvailability = {
    readonly canGenerate: boolean;
    /** Statuses only move forward, so a block at Signed can never be lifted. */
    readonly hideGenerate: boolean;
    readonly blockedHint?: Keyword;
};

// Mirrors the domain's `ensureCanGenerateDocument` guards so a blocked generate
// is handled up front instead of failing server-side. A temporary block explains
// itself with the keyword the server would have surfaced as a toast; a permanent
// one just drops the button.
function decisionGenerateAvailability({
    isSigned,
    isBlocked,
    blockedHint,
}: {
    readonly isSigned: boolean;
    readonly isBlocked: boolean;
    readonly blockedHint: Keyword;
}): DecisionGenerateAvailability {
    if (isSigned) {
        return { canGenerate: false, hideGenerate: true };
    }

    return isBlocked
        ? { canGenerate: false, hideGenerate: false, blockedHint }
        : { canGenerate: true, hideGenerate: false };
}

export type { DecisionGenerateAvailability };
export { decisionGenerateAvailability };
