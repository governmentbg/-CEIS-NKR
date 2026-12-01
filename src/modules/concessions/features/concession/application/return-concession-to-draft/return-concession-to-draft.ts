import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { concessionRepository } from "../../infrastructure/concession-repository";

// A publication attempt that terminally failed returns the concession to Draft
// so the author can fix the data and publish again on the same notice. The
// transition is idempotent on the entity, so a redelivered event is a no-op.
export async function returnConcessionToDraft(
    concessionId: string,
): Promise<Result> {
    const concession = await concessionRepository.findById(concessionId);

    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const returnResult = concession.returnToDraft();

    if (!returnResult.isSuccess) {
        return returnResult;
    }

    await executeInTransaction(async () => {
        await concessionRepository.update(concession);
    });

    return success();
}
