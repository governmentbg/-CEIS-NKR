import {
    can32Identifier,
    can32InstancePath,
    can32StructuralInstanceCounts,
} from "./can-32.rows";

// The rows subtype 40 fixes. Derived from subtype 32's rather than restated:
// both notices describe the same concession through the same entity trees —
// GR-Organisations, GR-Buyer, GR-Lot and the whole of GR-Result sit at identical
// paths — so a copy would drift the first time one of them is corrected, and the
// two notices are published by the same concession days or years apart.
//
// `previousNotice` comes along unused: subtype 40 lays out no OPP-090-Procedure,
// which is why the modification notice cites its predecessor through
// BT-1501(n)-Contract instead.
export const canModif40InstancePath = {
    ...can32InstancePath,
    // GR-Modification is the notice-level section; GR-ContractModification is
    // the repeatable row the modification itself lives in, and the app owns its
    // first and only instance.
    contractModification: "0.0",
    // GR-ModificationSectionsIdentifers, the repeatable row inside that
    // modification carrying one changed-section reference.
    modificationSectionIdentifier: "0.0.0",
} as const;

export const canModif40Identifier = can32Identifier;

// The three organisations subtype 32 fixes, plus the single contract
// modification: a concession amendment is one change to one settled contract, so
// the row is the app's and the editor neither removes nor multiplies it.
export const canModif40StructuralInstanceCounts = {
    ...can32StructuralInstanceCounts,
    "GR-ContractModification": 1,
} as const;
