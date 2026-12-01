import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
// Imported by file path rather than the publication feature's barrel: that
// feature already depends on this one, so routing the back-edge through the
// barrel would make the feature dependency graph cyclic.
import { isConcessionSubjectLockedByAwardNotice } from "../../../concession-publication/application/is-concession-subject-locked";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { getAmendmentTermContext } from "../get-amendment-term-context/get-amendment-term-context";
import type { UpdateConcessionBasicDataInput } from "./update-concession-basic-data.validation";

// The subject lock is decided on the locked row, which the award-notice create
// takes too, so a save racing that create either sees the notice or commits
// before the create decides its regime
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export async function updateConcessionBasicDataUseCase(
    concession: Concession,
    input: UpdateConcessionBasicDataInput,
): Promise<Result> {
    return executeInTransactionForResult(async () => {
        const lockedConcession = await concessionRepository.findByIdForUpdate(
            concession.id,
        );
        if (!lockedConcession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const expectedStatus = lockedConcession.status;
        const [isSubjectLocked, amendmentTermContext] = await Promise.all([
            isConcessionSubjectLockedByAwardNotice(lockedConcession),
            getAmendmentTermContext(lockedConcession),
        ]);
        const updateResult = lockedConcession.updateConcessionBasicData(input, {
            ...amendmentTermContext,
            isSubjectLocked,
        });
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        const updated = await concessionRepository.updateIfUnchanged(
            lockedConcession,
            expectedStatus,
        );

        if (!updated) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notInDraftStatus,
            });
        }

        return success();
    });
}
