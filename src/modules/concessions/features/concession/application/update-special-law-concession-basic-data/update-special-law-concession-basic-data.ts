import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";
import type { UpdateSpecialLawConcessionBasicDataInput } from "./update-special-law-concession-basic-data.validation";

export async function updateSpecialLawConcessionBasicDataUseCase(
    concession: Concession,
    input: UpdateSpecialLawConcessionBasicDataInput,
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
        const updateResult = lockedConcession.updateSpecialLawBasicData({
            concessionName: input.concessionName,
            concedentName: input.concedentName,
            geoLat: input.geoLat,
            geoLng: input.geoLng,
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
