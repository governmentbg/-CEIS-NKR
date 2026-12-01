import "server-only";

import {
    type ConcessionSubcontractingContractUsage,
    concessionSubcontractingReadOnlyRepository,
} from "../../infrastructure/concession-subcontracting-read-only-repository";
import type { GetConcessionSubcontractingListUsageInput } from "./get-concession-subcontracting-list-usage.validation";

export function getConcessionSubcontractingListUsage(
    input: GetConcessionSubcontractingListUsageInput,
): Promise<readonly ConcessionSubcontractingContractUsage[]> {
    return concessionSubcontractingReadOnlyRepository.findListEntryUsage(input);
}
