// The minimum width a minted publication number's counter is padded to. Not a
// cap: a counter value that ever exceeds it widens the number rather than
// wrapping or truncating.
const minMintedPublicationNumberDigits = 6;

// The register's own placeholder shape for a notice no provider will ever
// number: a fixed literal marker, distinct from both a TED OJ number and the
// Lot ID shape, so a reader can never mistake it for an externally-reported
// reference. Shared by every module minting from the one registry-wide counter,
// so the series never carries two shapes
// (docs/adr/0013-concession-amendment-publication-forms.md).
export function formatMintedPublicationNumber(sequence: number): string {
    return `F-${String(sequence).padStart(minMintedPublicationNumberDigits, "0")}`;
}
