// The published corrigendum triggers apply-back, which deletes the amendment row
// and 404s every page under it. The flag only opens the dialog on the original
// that explains the wait, so a hand-typed URL can at worst show it again.
//
// Set by whichever step ends the amendment's life: publishing it, when that is
// itself the publication, or confirming its Държавен вестник issue, when the
// publish only parked it
// (docs/adr/0022-procedure-amendment-gazette-publication.md).
export const amendmentMergeNoticeQuery = "fromPublishedAmendment=1";
