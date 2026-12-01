import { createUuid } from "@/building-blocks/domain/ids";
import { expectSuccessResult } from "@/tests/default-assertions";

import { createProcedureAction } from "../../modules/procedures/features/procedure/application/create-procedure/create-procedure.action";

// Lives outside `src/modules` because it spans the concessions and procedures
// modules, which may not import each other — the same reason
// public-procedure-register-initial-data-factory does.

/**
 * A concession's `procedureId` is a real foreign key, so a procedure-born
 * concession needs a procedure row to point at. Created through the real action
 * under whichever concedent is signed in, which is the caller that is about to
 * own the concession.
 */
export async function createOriginProcedure(): Promise<string> {
    const result = await createProcedureAction({
        concessionName: `Процедура ${createUuid()}`,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(result);

    return result.value.procedureId;
}
