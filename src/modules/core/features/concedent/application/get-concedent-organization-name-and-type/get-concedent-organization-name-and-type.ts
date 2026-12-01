import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export type ConcedentOrganizationNameAndType = {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concedentType: ConcedentType;
};

// Part of the read-only core contract (docs/modular-monolith.md, "Public APIs
// And Barrel Exports"): a pure read without an authorization check, consumed
// by already-authorized server-side callers that pass a server-loaded
// organization id, never user input.
export async function getConcedentOrganizationNameAndType(
    organizationId: string,
): Promise<ConcedentOrganizationNameAndType | null> {
    return concedentReadOnlyRepository.findOrganizationNameAndTypeByOrganizationId(
        organizationId,
    );
}
