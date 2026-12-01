import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import type { ConcessionSubcontractingListEntryView } from "../../infrastructure/concession-subcontracting-read-only-repository";
import { concessionSubcontractingRepository } from "../../infrastructure/concession-subcontracting-repository";
import { findOrCreateConcessionSubcontracting } from "../find-or-create-concession-subcontracting";
import type { UpdateConcessionSubcontractingInfoInput } from "./update-concession-subcontracting-info.validation";

export interface UpdateConcessionSubcontractingInfoResult {
    readonly activities: readonly ConcessionSubcontractingListEntryView[];
}

// Removing an activity drops it off every contract that selected it;
// the UI warns about that before submitting, not this use case.
export async function updateConcessionSubcontractingInfo(
    concession: Concession,
    input: UpdateConcessionSubcontractingInfoInput,
): Promise<Result<UpdateConcessionSubcontractingInfoResult>> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const findOrCreateResult = await findOrCreateConcessionSubcontracting(
        input.concessionId,
    );
    if (!findOrCreateResult.isSuccess) {
        return findOrCreateResult;
    }

    const concessionSubcontracting = findOrCreateResult.value;
    const updateResult = concessionSubcontracting.updateInfo({
        conditionsOnSubcontracting: input.conditionsOnSubcontracting,
        participantDeclaredSubcontractorsInApplication:
            input.participantDeclaredSubcontractorsInApplication,
        applicationSpecifiesNamedSubcontractors:
            input.applicationSpecifiesNamedSubcontractors,
        subcontractedSharePercentage: input.subcontractedSharePercentage,
        activities: input.activities,
    });
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(() =>
        concessionSubcontractingRepository.save(concessionSubcontracting),
    );

    return success({
        activities: concessionSubcontracting.activities.map(toListEntryView),
    });
}

function toListEntryView(entry: {
    readonly id: string;
    readonly value: string;
}): ConcessionSubcontractingListEntryView {
    return { id: entry.id, value: entry.value };
}
