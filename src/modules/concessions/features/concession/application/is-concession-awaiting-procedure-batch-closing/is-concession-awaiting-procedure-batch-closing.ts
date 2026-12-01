import "server-only";

import { isProcedureBatchOpen } from "@/modules/procedures/contract";
import type { Concession } from "../../domain/concession";

export async function isConcessionAwaitingProcedureBatchClosing(
    concession: Concession,
): Promise<boolean> {
    if (concession.procedureId === null) {
        return false;
    }

    return isProcedureBatchOpen(concession.procedureId);
}
