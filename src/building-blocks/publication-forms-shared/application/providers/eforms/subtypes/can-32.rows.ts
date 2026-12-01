// The rows subtype 32 fixes: the entities every concession award notice has,
// each at the instance path the seed creates it at and under the technical
// identifier the rest of the notice references it by.
//
// Declared here rather than in the seed because three places need to agree — the
// seed writes these rows, the bindings target them, and the subtype descriptor
// counts the app-owned organisations so the editor keeps them in place. Any of
// the three drifting on its own is a notice that describes the wrong entity.

export const can32InstancePath = {
    concedentOrganization: "0.0",
    concedentTouchPoint: "0.0.0",
    reviewBodyOrganization: "0.1",
    winnerOrganization: "0.2",
    // eForms lets an organisation hold several legal identifiers, so the
    // identifier is its own repeatable row inside the organisation's; the
    // concessionaire's registration data fills the first.
    winnerOrganizationIdentifier: "0.2.0",
    buyer: "0.0",
    lot: "0.0",
    previousNotice: "0.0",
    // The tendering party carries the tenderer that makes it up as its own
    // repeatable row, so the party's identity sits a level above the tenderer's
    // answers.
    tenderingParty: "0.0",
    tenderer: "0.0.0",
    settledContract: "0.0",
    settledContractTenderReference: "0.0.0",
    lotTender: "0.0",
    lotResult: "0.0",
    lotResultTenderReference: "0.0.0",
    lotResultContractReference: "0.0.0",
} as const;

// Kept in step with the paths above: the organisation rows are the first three
// instances of GR-Organisations, so their identifiers are the first three of the
// ORG scheme. Written as answers by the seed rather than left to be derived from
// the row index — see `publication-form-instance-identity.ts`.
export const can32Identifier = {
    concedentOrganization: "ORG-0001",
    reviewBodyOrganization: "ORG-0002",
    winnerOrganization: "ORG-0003",
    concedentTouchPoint: "TPO-0001",
    lot: "LOT-0001",
    tenderingParty: "TPA-0001",
    settledContract: "CON-0001",
    lotTender: "TEN-0001",
} as const;

// The identity field each of those schemes stores its identifier in.
export const eformsIdentityNodeId = {
    organization: "OPT-200-Organization-Company",
    touchPoint: "OPT-201-Organization-TouchPoint",
    lot: "BT-137-Lot",
    tenderingParty: "OPT-210-Tenderer",
    settledContract: "OPT-316-Contract",
    lotTender: "OPT-321-Tender",
} as const;

// The concedent, the review body and the winner — the three organisations above.
export const can32StructuralInstanceCounts = {
    "GR-Organisations": 3,
} as const;
