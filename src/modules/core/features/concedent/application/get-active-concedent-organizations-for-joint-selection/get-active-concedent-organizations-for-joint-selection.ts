import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export type JointConcedentOption = {
    readonly organizationId: string;
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concedentType: ConcedentType;
};

// The concedents a joint concession (чл. 17, ал. 6 ЗК) may name as its other
// parties: every active one but the concedent conducting the procedure. Both the
// picker offered to the author and the create use case read this same set, so
// what is offered and what is accepted cannot diverge, and self-selection is
// impossible because the conducting concedent is excluded by the query.
//
// Part of the read-only core contract (docs/modular-monolith.md, "Public APIs
// And Barrel Exports"): a pure read without an authorization check, consumed
// by already-authorized server-side callers.
export async function getActiveConcedentOrganizationsForJointSelection(input: {
    readonly excludeOrganizationId: string;
}): Promise<JointConcedentOption[]> {
    return concedentReadOnlyRepository.findActiveForJointSelection(
        input.excludeOrganizationId,
    );
}
