import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export interface ResolveConcedentOrganizationIdsForFilterInput {
    readonly concedentName?: string;
    readonly concedentTypes?: readonly ConcedentType[];
}

// null = no concedent-based restriction was requested (both inputs absent);
// an array = the requested name/type combination matched these organization
// ids, possibly none.
export async function resolveConcedentOrganizationIdsForFilter(
    input: ResolveConcedentOrganizationIdsForFilterInput,
): Promise<readonly string[] | null> {
    if (!input.concedentName && !input.concedentTypes?.length) {
        return null;
    }

    return concedentReadOnlyRepository.findOrganizationIdsByNameAndType(
        input.concedentName,
        input.concedentTypes,
    );
}
