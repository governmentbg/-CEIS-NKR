import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import type { Concedent } from "../../domain/concedent";
import type { ConcedentContactDetails } from "../../domain/concedent-contact-details";
import { concedentRepository } from "../../infrastructure/concedent-repository";
import { applyContactDetailsUpdates } from "../concedent-contact-details/apply-contact-details-updates";
import type { UpdateConcedentInput } from "./update-concedent.validation";

export async function updateConcedentUseCase(
    { contactDetails }: UpdateConcedentInput,
    concedent: Concedent,
    existingContactDetails: readonly ConcedentContactDetails[],
): Promise<Result> {
    const contactDetailsResult = applyContactDetailsUpdates(
        existingContactDetails,
        contactDetails,
    );

    if (!contactDetailsResult.isSuccess) {
        return contactDetailsResult;
    }

    const { domainEvents } = concedent.registerContactDetailsUpdated();

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concedent,
        operationType: applicationLogOperationType.updateConcedent,
    });

    await executeInTransaction(async () => {
        for (const updated of contactDetailsResult.value) {
            await concedentRepository.updateContactDetails(updated);
        }
        await queuedDomainEventDispatcher.dispatchMany(domainEvents);

        await writeLog({ concedentId: concedent.id });
    });

    return success();
}
