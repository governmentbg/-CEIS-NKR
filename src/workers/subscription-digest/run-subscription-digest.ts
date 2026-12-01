import "server-only";

import { createUuid } from "@/building-blocks/domain/ids";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    type ConcessionKindFilter,
    type ConcessionSubjectType,
    findChangedPubliclyVisibleConcessions,
    findPubliclyVisibleConcessions,
    type PubliclyVisibleConcessionDto,
} from "@/modules/concessions";
import { resolveConcedentOrganizationIdsForFilter } from "@/modules/core";
import {
    findChangedPubliclyVisibleProcedures,
    findPubliclyVisibleProcedures,
    type ConcessionKindFilter as ProcedureConcessionKindFilter,
    type ConcessionSubjectType as ProcedureConcessionSubjectType,
    type ProcedureType,
    type PubliclyVisibleProcedureDto,
} from "@/modules/procedures";
import {
    getLastDigestRunWatermark,
    listSubscriptionsForDigest,
    recordDigestRunCompleted,
    type SubscriberDigestRow,
} from "@/modules/subscriptions";
import {
    enqueueSubscriptionDigestEmails,
    type SubscriptionDigestEmailJob,
} from "./subscription-digest-email-job";
import {
    collectDistinctSubscribedConcessionIds,
    collectDistinctSubscribedProcedureIds,
    groupNewConcessionsFiltersByCanonicalKey,
    groupNewProceduresFiltersByCanonicalKey,
} from "./subscription-digest-matching";

// A procedure's publishedAt/updatedAt is stamped from a domain-event payload
// processed asynchronously off a queue, so a row can commit after the tick
// that should have swept it already queried. Trimming the window's upper
// bound by this margin — and persisting that trimmed value as the watermark,
// not the raw tick time — gives in-flight event processing time to land
// before the boundary passes it, so a late-committing row is deferred to the
// next tick instead of skipped forever.
const defaultDigestWatermarkGraceMs = 30 * 60 * 1000;

export interface RunSubscriptionDigestOptions {
    readonly asOf?: Date;
    // Scopes the digest sweep for parallel integration tests; must stay unset
    // in production.
    readonly subscriptionIds?: readonly string[];
    // Overrides defaultDigestWatermarkGraceMs for tests, which need a
    // zero-width grace so a procedure published moments ago lands inside the
    // window immediately; must stay unset in production.
    readonly graceMs?: number;
}

export interface SubscriptionDigestSummary {
    readonly matchedEmails: number;
}

interface SubscriberAggregate {
    readonly emailSubscriptionId: string;
    readonly email: string;
    readonly locale: SubscriberDigestRow["locale"];
    readonly newProcedures: Map<string, PubliclyVisibleProcedureDto>;
    readonly changedProcedures: Map<string, PubliclyVisibleProcedureDto>;
    readonly newConcessions: Map<string, PubliclyVisibleConcessionDto>;
    readonly changedConcessions: Map<string, PubliclyVisibleConcessionDto>;
}

export async function runSubscriptionDigest(
    options: RunSubscriptionDigestOptions = {},
): Promise<SubscriptionDigestSummary> {
    const tickStartedAt = options.asOf ?? new Date();
    const graceMs = options.graceMs ?? defaultDigestWatermarkGraceMs;
    const upperBound = new Date(tickStartedAt.getTime() - graceMs);
    const since = (await getLastDigestRunWatermark()) ?? upperBound;

    // Data gathering must fully succeed before the watermark advances; a
    // thrown error here leaves it untouched so the next run repeats the
    // whole window instead of silently skipping it.
    const aggregatesByEmailSubscriptionId = await gatherDigestData({
        since,
        upperBound,
        subscriptionIds: options.subscriptionIds,
    });

    const digestRunId = createUuid();
    const jobs = [...aggregatesByEmailSubscriptionId.values()].map(
        (aggregate): SubscriptionDigestEmailJob => ({
            digestRunId,
            emailSubscriptionId: aggregate.emailSubscriptionId,
            to: aggregate.email,
            locale: aggregate.locale,
            newProcedures: [...aggregate.newProcedures.values()],
            changedProcedures: [...aggregate.changedProcedures.values()],
            newConcessions: [...aggregate.newConcessions.values()],
            changedConcessions: [...aggregate.changedConcessions.values()],
        }),
    );

    // enqueueSubscriptionDigestEmails documents why this and the watermark
    // write must share one transaction.
    await executeInTransaction(async () => {
        if (jobs.length > 0) {
            await enqueueSubscriptionDigestEmails(jobs);
        }

        await recordDigestRunCompleted({
            id: digestRunId,
            startedAt: tickStartedAt,
            completedAt: upperBound,
            matchedEmailCount: aggregatesByEmailSubscriptionId.size,
        });
    });

    return {
        matchedEmails: aggregatesByEmailSubscriptionId.size,
    };
}

async function gatherDigestData({
    since,
    upperBound,
    subscriptionIds,
}: {
    readonly since: Date;
    readonly upperBound: Date;
    readonly subscriptionIds?: readonly string[];
}): Promise<Map<string, SubscriberAggregate>> {
    const rows = await listSubscriptionsForDigest(subscriptionIds);

    const aggregates = new Map<string, SubscriberAggregate>();

    function getAggregate(row: SubscriberDigestRow): SubscriberAggregate {
        let aggregate = aggregates.get(row.emailSubscriptionId);

        if (!aggregate) {
            aggregate = {
                emailSubscriptionId: row.emailSubscriptionId,
                email: row.email,
                locale: row.locale,
                newProcedures: new Map(),
                changedProcedures: new Map(),
                newConcessions: new Map(),
                changedConcessions: new Map(),
            };
            aggregates.set(row.emailSubscriptionId, aggregate);
        }

        return aggregate;
    }

    for (const group of groupNewProceduresFiltersByCanonicalKey(rows)) {
        const nonJointKinds = group.criteria.concessionKinds.filter(
            (kind) => kind !== "joint",
        ) as readonly ("state" | "municipal")[];

        const [
            concedentNameMatchOrganizationIds,
            concessionKindMatchOrganizationIds,
        ] = await Promise.all([
            group.criteria.concedentName
                ? resolveConcedentOrganizationIdsForFilter({
                      concedentName: group.criteria.concedentName,
                  })
                : Promise.resolve(null),
            nonJointKinds.length
                ? resolveConcedentOrganizationIdsForFilter({
                      concedentTypes: nonJointKinds,
                  })
                : Promise.resolve(null),
        ]);

        const matches = await findPubliclyVisibleProcedures({
            concessionName: group.criteria.concessionName ?? undefined,
            procedureTypes: group.criteria.procedureTypes.length
                ? (group.criteria.procedureTypes as readonly ProcedureType[])
                : undefined,
            subjectTypes: group.criteria.subjectTypes.length
                ? (group.criteria
                      .subjectTypes as readonly ProcedureConcessionSubjectType[])
                : undefined,
            isAboveEuropeanThreshold:
                group.criteria.isAboveEuropeanThreshold ?? undefined,
            concessionKinds: group.criteria.concessionKinds.length
                ? (group.criteria
                      .concessionKinds as readonly ProcedureConcessionKindFilter[])
                : undefined,
            concedentNameMatchOrganizationIds:
                concedentNameMatchOrganizationIds ?? undefined,
            concessionKindMatchOrganizationIds:
                concessionKindMatchOrganizationIds ?? undefined,
            noticePublishedFrom: since,
            noticePublishedBefore: upperBound,
        });

        for (const row of group.rows) {
            const aggregate = getAggregate(row);
            for (const match of matches) {
                aggregate.newProcedures.set(match.id, match);
            }
        }
    }

    const procedureChangeGroups = collectDistinctSubscribedProcedureIds(rows);
    const changedMatches = await findChangedPubliclyVisibleProcedures(
        procedureChangeGroups.map((group) => group.procedureId),
        since,
        upperBound,
    );
    const changedById = new Map(
        changedMatches.map((match) => [match.id, match]),
    );

    for (const group of procedureChangeGroups) {
        const match = changedById.get(group.procedureId);
        if (!match) {
            continue;
        }

        for (const row of group.rows) {
            getAggregate(row).changedProcedures.set(match.id, match);
        }
    }

    for (const group of groupNewConcessionsFiltersByCanonicalKey(rows)) {
        const nonJointKinds = group.criteria.concessionKinds.filter(
            (kind) => kind !== "joint",
        ) as readonly ("state" | "municipal")[];

        const [
            concedentNameMatchOrganizationIds,
            concessionKindMatchOrganizationIds,
        ] = await Promise.all([
            group.criteria.concedentName
                ? resolveConcedentOrganizationIdsForFilter({
                      concedentName: group.criteria.concedentName,
                  })
                : Promise.resolve(null),
            nonJointKinds.length
                ? resolveConcedentOrganizationIdsForFilter({
                      concedentTypes: nonJointKinds,
                  })
                : Promise.resolve(null),
        ]);

        const matches = await findPubliclyVisibleConcessions({
            concessionName: group.criteria.concessionName ?? undefined,
            concessionaireName: group.criteria.concessionaireName ?? undefined,
            subjectTypes: group.criteria.subjectTypes.length
                ? (group.criteria
                      .subjectTypes as readonly ConcessionSubjectType[])
                : undefined,
            isAboveEuropeanThreshold:
                group.criteria.isAboveEuropeanThreshold ?? undefined,
            hasRelatedProcedure:
                group.criteria.hasRelatedProcedure ?? undefined,
            districtIds: group.criteria.districtIds.length
                ? group.criteria.districtIds
                : undefined,
            municipalityIds: group.criteria.municipalityIds.length
                ? group.criteria.municipalityIds
                : undefined,
            settlementIds: group.criteria.settlementIds.length
                ? group.criteria.settlementIds
                : undefined,
            concessionKinds: group.criteria.concessionKinds.length
                ? (group.criteria
                      .concessionKinds as readonly ConcessionKindFilter[])
                : undefined,
            concedentNameMatchOrganizationIds:
                concedentNameMatchOrganizationIds ?? undefined,
            concessionKindMatchOrganizationIds:
                concessionKindMatchOrganizationIds ?? undefined,
            noticePublishedFrom: since,
            noticePublishedBefore: upperBound,
        });

        for (const row of group.rows) {
            const aggregate = getAggregate(row);
            for (const match of matches) {
                aggregate.newConcessions.set(match.id, match);
            }
        }
    }

    const concessionChangeGroups = collectDistinctSubscribedConcessionIds(rows);
    const changedConcessionMatches =
        await findChangedPubliclyVisibleConcessions(
            concessionChangeGroups.map((group) => group.concessionId),
            since,
            upperBound,
        );
    const changedConcessionById = new Map(
        changedConcessionMatches.map((match) => [match.id, match]),
    );

    for (const group of concessionChangeGroups) {
        const match = changedConcessionById.get(group.concessionId);
        if (!match) {
            continue;
        }

        for (const row of group.rows) {
            getAggregate(row).changedConcessions.set(match.id, match);
        }
    }

    for (const [emailSubscriptionId, aggregate] of aggregates) {
        if (
            aggregate.newProcedures.size === 0 &&
            aggregate.changedProcedures.size === 0 &&
            aggregate.newConcessions.size === 0 &&
            aggregate.changedConcessions.size === 0
        ) {
            aggregates.delete(emailSubscriptionId);
        }
    }

    return aggregates;
}
