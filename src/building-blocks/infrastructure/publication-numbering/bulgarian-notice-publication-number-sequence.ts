// The single, registry-wide counter every Bulgarian-published notice's minted
// publication number draws its sequence value from — concession and procedure
// notices alike — for a notice whose provider left `publicationNumber` null.
// Persisted as the counter row key, so it must stay stable and distinct from
// the Lot ID counters.
export const bulgarianNoticePublicationNumberSequenceName =
    "bulgarian-notice-publication";
