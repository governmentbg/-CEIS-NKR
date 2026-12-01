// The rows subtype 19 fixes, on the same terms as `can-32.rows.ts`: the
// concession notice has no result tree, so its organisations are the concedent
// and the review body alone.

export const cn19InstancePath = {
    concedentOrganization: "0.0",
    concedentTouchPoint: "0.0.0",
    reviewBodyOrganization: "0.1",
    buyer: "0.0",
    lot: "0.0",
    lotPlaceOfPerformance: "0.0.0",
    procedurePlaceOfPerformance: "0.0",
} as const;

export const cn19Identifier = {
    concedentOrganization: "ORG-0001",
    reviewBodyOrganization: "ORG-0002",
    concedentTouchPoint: "TPO-0001",
    lot: "LOT-0001",
} as const;

// The concedent and the review body.
export const cn19StructuralInstanceCounts = {
    "GR-Organisations": 2,
} as const;
