import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { createConcessionAmendmentNotice } from "../../../concession-publication";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { createConcessionEnrichmentWorkingCopyUseCase } from "../create-concession-amendment/create-concession-amendment";

// The working copy of a migrated ЗПБ or ЗВ concession together with the
// corrigendum of its Формуляр, in one transaction, so that a concession never
// has the one without the other.
export function createConcessionEnrichmentWorkingCopy(
    concessionId: string,
): Promise<Result<{ amendmentId: string }>> {
    return executeInTransactionForResult(async () => {
        const original = await concessionRepository.findById(concessionId);
        if (!original) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const copyResult =
            await createConcessionEnrichmentWorkingCopyUseCase(original);
        if (!copyResult.isSuccess) {
            return copyResult;
        }

        const { amendmentId } = copyResult.value;
        const workingCopy = await concessionRepository.findById(amendmentId);
        if (!workingCopy) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const noticeResult = await createConcessionAmendmentNotice({
            concession: workingCopy,
        });
        if (!noticeResult.isSuccess) {
            return noticeResult;
        }

        return success({ amendmentId });
    });
}
