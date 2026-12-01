import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import type {
    ConcessionTerminationInfo,
    ConcessionTerminationInfoDataInput,
} from "../../domain/concession-termination-info";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import { loadConcessionTerminationInfoSummary } from "../concession-termination-info-summary";
import type { UpdateConcessionTerminationInfoDataInput } from "./update-concession-termination-info-data.validation";

export async function updateConcessionTerminationInfoData(
    terminationInfo: ConcessionTerminationInfo,
    concession: Concession,
    input: UpdateConcessionTerminationInfoDataInput,
): Promise<Result> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const { contractSignedOn } =
        await loadConcessionTerminationInfoSummary(concession);
    const updateResult = terminationInfo.updateData(toDataInput(input), {
        contractSignedOn,
    });
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    if (!updateResult.value.changed) {
        return success();
    }

    const persisted = await executeInTransaction(() =>
        concessionTerminationInfoRepository.updateIfUnchanged(terminationInfo),
    );
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.invalidStatusTransition,
        });
    }

    return success();
}

function toDataInput(
    input: UpdateConcessionTerminationInfoDataInput,
): ConcessionTerminationInfoDataInput {
    const { terminationInfoId: _terminationInfoId, ...data } = input;

    return data;
}
