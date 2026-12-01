export const PublicationFormKind = {
    EformsTed: "eforms_ted",
    BgNational: "bg_national",
} as const;

export type PublicationFormKind =
    (typeof PublicationFormKind)[keyof typeof PublicationFormKind];

export function isValidPublicationFormKind(
    value: string,
): value is PublicationFormKind {
    return Object.values(PublicationFormKind).includes(
        value as PublicationFormKind,
    );
}
