import type { PublicationFormFieldBinding } from "../../../../domain";
import { can32Bindings } from "./can-32.bindings";

// The light-regime award notice describes the same concession through the same
// entity trees as the standard one, and subtype 35 lays out every node subtype
// 32 does bar the GPA coverage statement (BT-115-Lot), which the award notice
// leaves author-entered and does not bind. So the bindings are subtype 32's
// outright rather than a copy that would drift the first time one of them is
// corrected. Where subtype 35 relaxes a requirement subtype 32 makes — the EU
// funding answer, the award criteria — the binding still answers it when the
// register holds the value: the officer gains nothing by having it left out
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export const canSocial35Bindings: readonly PublicationFormFieldBinding[] =
    can32Bindings;
