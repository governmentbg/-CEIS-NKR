import "server-only";

import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import { concedentRepository } from "../../infrastructure/concedent-repository";

// Part of the read-only core contract (docs/modular-monolith.md, "Public APIs
// And Barrel Exports"): a pure read without an authorization check, consumed
// by already-authorized server-side callers that pass a server-loaded
// organization id, never user input. It loads the contact-details entities so
// validity comes from the single domain source of truth
// (ConcedentContactDetails.isValid) instead of a duplicated rule set.
export async function areConcedentContactDetailsValid(
    organizationId: string,
): Promise<boolean> {
    const concedent =
        await concedentRepository.findByOrganizationId(organizationId);
    if (!concedent) {
        return false;
    }

    const contactDetails = await concedentRepository.findContactDetails(
        concedent.id,
    );

    return [
        ConcedentContactDetailsType.Concedent,
        ConcedentContactDetailsType.Service,
    ].every(
        (type) =>
            contactDetails
                .find((details) => details.type === type)
                ?.isValid() === true,
    );
}
