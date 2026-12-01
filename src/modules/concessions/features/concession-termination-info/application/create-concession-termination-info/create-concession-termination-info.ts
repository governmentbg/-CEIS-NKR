import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    executeInTransaction,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import { isTerminationInfoAvailable } from "../is-termination-info-available";
import {
    loadZpbDepositPrefill,
    type ZpbDepositPrefill,
} from "../zpb-deposit-prefill";

const noPrefill: ZpbDepositPrefill = {
    depositName: null,
    depositSections: null,
    resourceType: null,
};

function alreadyExists(): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword:
            str.concessions.errors.concessionTerminationInfoAlreadyExists,
    });
}

// The existence check is not atomic, so the unique concessionId index is what
// separates two concurrent creates; the loser is reported as an existing record.
export async function createConcessionTerminationInfo(
    concession: Concession,
): Promise<Result<{ terminationInfoId: string }>> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    if (
        !isTerminationInfoAvailable({
            law: concession.law,
            status: concession.status,
            isAmendment: concession.isAmendment,
        })
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.concessionTerminationInfoNotAvailable,
        });
    }

    const [existing, prefill] = await Promise.all([
        concessionTerminationInfoRepository.findByConcessionId(concession.id),
        concession.law === ConcessionLaw.Zpb
            ? loadZpbDepositPrefill(concession.id)
            : noPrefill,
    ]);
    if (existing) {
        return alreadyExists();
    }

    const createResult = ConcessionTerminationInfo.create({
        concessionId: concession.id,
        law: concession.law,
        ...prefill,
    });
    if (!createResult.isSuccess) {
        return createResult;
    }

    const { concessionTerminationInfo } = createResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.createConcessionTerminationInfo,
    });

    try {
        await executeInTransaction(async () => {
            await concessionTerminationInfoRepository.create(
                concessionTerminationInfo,
            );
            await writeLog({
                concessionId: concession.id,
                terminationInfoId: concessionTerminationInfo.id,
            });
        });
    } catch (error) {
        if (isUniqueConstraintViolation(error)) {
            return alreadyExists();
        }

        throw error;
    }

    return success({ terminationInfoId: concessionTerminationInfo.id });
}
