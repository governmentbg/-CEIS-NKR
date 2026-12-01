import "server-only";

import {
    type ConcessionSubcontractingView,
    concessionSubcontractingReadOnlyRepository,
} from "../../infrastructure/concession-subcontracting-read-only-repository";

export function getConcessionSubcontracting(
    concessionId: string,
): Promise<ConcessionSubcontractingView> {
    return concessionSubcontractingReadOnlyRepository.findViewByConcessionId(
        concessionId,
    );
}
