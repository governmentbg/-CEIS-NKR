import "server-only";

import type {
    PublicationFormAnswerValue,
    PublicationFormBindingResolver,
} from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../concession";
import {
    createConcessionBindingResolver,
    preloadConcessionBindingResolver,
} from "../../concession-publication";

const reportingYearSourceId = "executionInfo.reportingYear";

// The one fact the report holds that the concession does not. Typed on the
// year alone so the entity and the read-only record both qualify.
export interface ConcessionExecutionInfoBindingSource {
    readonly reportingYear: number;
}

function executionInfoValues(
    executionInfo: ConcessionExecutionInfoBindingSource,
): Record<string, PublicationFormAnswerValue> {
    return { [reportingYearSourceId]: String(executionInfo.reportingYear) };
}

function compose(
    concessionResolver: PublicationFormBindingResolver,
    executionInfo: ConcessionExecutionInfoBindingSource,
): PublicationFormBindingResolver {
    return {
        unboundSourceIds: concessionResolver.unboundSourceIds,
        blankTolerantSourceIds: concessionResolver.blankTolerantSourceIds,
        async resolve(sourceIds) {
            const own = executionInfoValues(executionInfo);
            const resolved = await concessionResolver.resolve(
                sourceIds.filter((sourceId) => !Object.hasOwn(own, sourceId)),
            );

            for (const sourceId of sourceIds) {
                if (Object.hasOwn(own, sourceId)) {
                    resolved[sourceId] = own[sourceId];
                }
            }

            return resolved;
        },
    };
}

// The shared concession resolver — the law, the concedent, the concession's
// own facts — composed with the report's year, so the hidden law node, Section
// I and the year all resolve from the rows of record on every load, save,
// validate and submit.
export function createConcessionExecutionInfoBindingResolver(
    concession: Concession,
    executionInfo: ConcessionExecutionInfoBindingSource,
): PublicationFormBindingResolver {
    return compose(createConcessionBindingResolver(concession), executionInfo);
}

// Same answers, resolved up front instead of on demand, for a caller that
// syncs bindings inside a transaction.
export async function preloadConcessionExecutionInfoBindingResolver(
    concession: Concession,
    executionInfo: ConcessionExecutionInfoBindingSource,
): Promise<PublicationFormBindingResolver> {
    return compose(
        await preloadConcessionBindingResolver(concession),
        executionInfo,
    );
}
