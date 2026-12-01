import "server-only";

import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export type ConcedentOrganizationPickerOption = {
    readonly organizationId: string;
    readonly organizationName: string;
};

// Part of the read-only core contract (docs/modular-monolith.md, "Public APIs
// And Barrel Exports"): a pure read without an authorization check, consumed
// by already-authorized server-side callers, never user input.
export async function getConcedentOrganizationsForPicker(): Promise<
    ConcedentOrganizationPickerOption[]
> {
    return concedentReadOnlyRepository.findAllForPicker();
}
