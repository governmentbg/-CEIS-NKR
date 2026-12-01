import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import {
    confirmSubscriptionAction,
    getLastDigestRunWatermark,
    subscribeToConcessionChangesAction,
    subscribeToNewConcessionsAction,
    subscribeToNewProceduresAction,
    subscribeToProcedureChangesAction,
} from "@/modules/subscriptions";
import {
    enqueueSubscriptionDigestEmailsMock,
    resolveConcedentOrganizationIdsForFilterMock,
    sendEmailMock,
} from "@/tests/integration/module-test-doubles";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { ConcessionPublicationStatus } from "../../../../modules/concessions/features/concession-publication/domain/concession-publication-status";
import {
    attachConcessionAmendmentNotice,
    attachConcessionExecutionInfo,
    attachConcessionPublication,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
    markConcessionPublicationPublished,
} from "../../../../modules/concessions/tests/integration/concession-initial-data-factory";
import {
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
} from "../../../../modules/procedures/features/procedure/tests/integration/procedure-initial-data-factory";
import { publicProcedureTestingRepository } from "../../../../modules/procedures/features/procedure/tests/integration/public-procedure-testing-repository";
import { emailSubscriptionTestingRepository } from "../../../../modules/subscriptions/tests/integration/email-subscription-testing-repository";
import { runSubscriptionDigest } from "../../run-subscription-digest";

async function primeWatermark(): Promise<Date> {
    const primingAsOf = new Date();
    await runSubscriptionDigest({
        asOf: primingAsOf,
        subscriptionIds: [],
        graceMs: 0,
    });
    return primingAsOf;
}

async function subscriptionIdFor(email: string): Promise<string> {
    const persisted =
        await emailSubscriptionTestingRepository.findByEmail(email);
    if (!persisted) {
        throw new Error(`Expected a subscription to exist for ${email}.`);
    }
    return persisted.id;
}

function latestSentConfirmationCode(): string {
    const lastCall = sendEmailMock.mock.calls.at(-1) as
        | [{ template: { props: { code: string } } }]
        | undefined;
    const code = lastCall?.[0]?.template.props.code;
    if (!code) {
        throw new Error("Expected a confirmation email to have been sent.");
    }

    return code;
}

// The digest only ever sees confirmed subscriptions, so every subscriber in
// this suite is created through the real subscribe-then-confirm flow rather
// than seeded directly.
async function subscribeAndConfirmToNewProcedures(
    input: Parameters<typeof subscribeToNewProceduresAction>[0],
): Promise<void> {
    await subscribeToNewProceduresAction(input);
    const code = latestSentConfirmationCode();
    await confirmSubscriptionAction({ email: input.email, code });
}

async function subscribeAndConfirmToProcedureChanges(
    input: Parameters<typeof subscribeToProcedureChangesAction>[0],
): Promise<void> {
    await subscribeToProcedureChangesAction(input);
    const code = latestSentConfirmationCode();
    await confirmSubscriptionAction({ email: input.email, code });
}

async function subscribeAndConfirmToNewConcessions(
    input: Parameters<typeof subscribeToNewConcessionsAction>[0],
): Promise<void> {
    await subscribeToNewConcessionsAction(input);
    const code = latestSentConfirmationCode();
    await confirmSubscriptionAction({ email: input.email, code });
}

async function subscribeAndConfirmToConcessionChanges(
    input: Parameters<typeof subscribeToConcessionChangesAction>[0],
): Promise<void> {
    await subscribeToConcessionChangesAction(input);
    const code = latestSentConfirmationCode();
    await confirmSubscriptionAction({ email: input.email, code });
}

async function createPublicConcession(input: {
    readonly concessionName: string;
    readonly publishedAt: Date;
}): Promise<{ concessionId: string }> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Digest Concedent Org"),
        concedentName: uniqueName("Digest Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: input.concessionName,
    });
    await forceOpenConcession({ concessionId });
    const { concessionPublicationId } = await attachConcessionPublication({
        concessionId,
    });
    await markConcessionPublicationPublished({
        concessionPublicationId,
        publishedAt: input.publishedAt,
    });

    return { concessionId };
}

beforeEach(() => {
    sendEmailMock.mockClear();
    enqueueSubscriptionDigestEmailsMock.mockReset();
    resolveConcedentOrganizationIdsForFilterMock.mockReset();
});

describe("runSubscriptionDigest", () => {
    describe("success", () => {
        it("enqueues a digest email for a listing subscriber matching a newly published procedure", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            await createConcedentOfficer({
                organizationName: uniqueName("Digest Concedent Org"),
                concedentName: uniqueName("Digest Concedent"),
            });
            const concessionName = uniqueName("Digest Sunny Beach");
            await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("PN"),
                publishedAt: new Date(primingAsOf.getTime() + 10),
            });
            const email = uniqueEmail("digest-listing-subscriber");
            await subscribeAndConfirmToNewProcedures({
                email,
                filters: { concessionName },
            });
            const subscriptionId = await subscriptionIdFor(email);

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
            expect(
                enqueueSubscriptionDigestEmailsMock.mock.calls[0]?.[0],
            ).toEqual([expect.objectContaining({ to: email })]);
        });

        it("enqueues a digest email for a procedure subscriber whose subscribed publication changed", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            await createConcedentOfficer({
                organizationName: uniqueName("Digest Concedent Org"),
                concedentName: uniqueName("Digest Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("Digest Changed Concession"),
                publicationNumber: uniqueName("PN"),
                publishedAt: new Date(primingAsOf.getTime() - 60_000),
            });
            const email = uniqueEmail("digest-procedure-subscriber");
            await subscribeAndConfirmToProcedureChanges({
                email,
                procedureId,
            });
            const subscriptionId = await subscriptionIdFor(email);
            // A fresh row's createdAt/updatedAt default to real "now", which
            // is already after primingAsOf since wall-clock time only moves
            // forward.
            await publicProcedureTestingRepository.createPublishedCorrigendum(
                procedureId,
                new Date(),
            );

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
        });

        it("enqueues a digest email for a listing subscriber matching a newly published concession", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            const concessionName = uniqueName("Digest Sunny Beach");
            await createPublicConcession({
                concessionName,
                publishedAt: new Date(primingAsOf.getTime() + 10),
            });
            const email = uniqueEmail("digest-concession-listing-subscriber");
            await subscribeAndConfirmToNewConcessions({
                email,
                filters: { concessionName },
            });
            const subscriptionId = await subscriptionIdFor(email);

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
            expect(
                enqueueSubscriptionDigestEmailsMock.mock.calls[0]?.[0],
            ).toEqual([expect.objectContaining({ to: email })]);
        });

        it("enqueues a digest email for a concession subscriber whose subscribed concession changed", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            const { concessionId } = await createPublicConcession({
                concessionName: uniqueName("Digest Changed Concession"),
                publishedAt: new Date(primingAsOf.getTime() - 60_000),
            });
            const email = uniqueEmail("digest-concession-subscriber");
            await subscribeAndConfirmToConcessionChanges({
                email,
                concessionId,
            });
            const subscriptionId = await subscriptionIdFor(email);
            // A fresh row's createdAt/updatedAt default to real "now", which
            // is already after primingAsOf since wall-clock time only moves
            // forward.
            await attachConcessionAmendmentNotice({
                concessionId,
                status: ConcessionPublicationStatus.Published,
                publishedAt: new Date(),
            });

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
        });

        it("enqueues a digest email for a concession subscriber when execution information is published", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            const { concessionId } = await createPublicConcession({
                concessionName: uniqueName("Digest Execution Info Concession"),
                publishedAt: new Date(primingAsOf.getTime() - 60_000),
            });
            const email = uniqueEmail("digest-execution-info-subscriber");
            await subscribeAndConfirmToConcessionChanges({
                email,
                concessionId,
            });
            const subscriptionId = await subscriptionIdFor(email);
            await attachConcessionExecutionInfo({
                concessionId,
                status: ConcessionPublicationStatus.Published,
                publishedAt: new Date(),
            });

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 1 });
            expect(enqueueSubscriptionDigestEmailsMock).toHaveBeenCalledTimes(
                1,
            );
        });

        it("does not report a concession whose execution information is only drafted", async () => {
            // Arrange — the concession itself predates the watermark, so only
            // the report could make it count as changed.
            const { concessionId } = await createPublicConcession({
                concessionName: uniqueName("Digest Draft Execution Info"),
                publishedAt: new Date("2024-05-01T10:00:00.000Z"),
            });
            await primeWatermark();
            const email = uniqueEmail("digest-draft-execution-info");
            await subscribeAndConfirmToConcessionChanges({
                email,
                concessionId,
            });
            const subscriptionId = await subscriptionIdFor(email);
            await attachConcessionExecutionInfo({ concessionId });

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 0 });
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
        });

        it("does not match a special-law concession by the stale concessionaire name its law hides", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            const concessionName = uniqueName(
                "Digest Stale Concessionaire Beach",
            );
            const concessionaireName = uniqueName(
                "Digest Stale Concessionaire",
            );
            const publishedAt = new Date(primingAsOf.getTime() + 10);
            const { concessionId } = await createPublicConcession({
                concessionName,
                publishedAt,
            });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { concessionaireName },
            });
            const email = uniqueEmail("digest-stale-concessionaire-subscriber");
            await subscribeAndConfirmToNewConcessions({
                email,
                filters: { concessionName, concessionaireName },
            });
            const subscriptionId = await subscriptionIdFor(email);

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(Math.max(Date.now(), publishedAt.getTime() + 1)),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 0 });
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
        });

        it("skips a subscriber with zero matches", async () => {
            // Arrange
            await primeWatermark();
            const email = uniqueEmail("digest-zero-match-subscriber");
            await subscribeAndConfirmToNewProcedures({
                email,
                filters: {
                    concessionName: uniqueName("Nothing Matches This"),
                },
            });
            const subscriptionId = await subscriptionIdFor(email);

            // Act
            const summary = await runSubscriptionDigest({
                asOf: new Date(),
                subscriptionIds: [subscriptionId],
                graceMs: 0,
            });

            // Assert
            expect(summary).toEqual({ matchedEmails: 0 });
            expect(enqueueSubscriptionDigestEmailsMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws on a data-gathering failure and leaves the watermark untouched", async () => {
            // Arrange
            await primeWatermark();
            const watermarkBefore = await getLastDigestRunWatermark();
            const email = uniqueEmail("digest-gathering-failure-subscriber");
            await subscribeAndConfirmToNewProcedures({
                email,
                filters: { concedentName: uniqueName("Any Concedent") },
            });
            const subscriptionId = await subscriptionIdFor(email);
            resolveConcedentOrganizationIdsForFilterMock.mockRejectedValueOnce(
                new Error("Simulated gathering failure"),
            );

            // Act
            const act = () =>
                runSubscriptionDigest({
                    asOf: new Date(),
                    subscriptionIds: [subscriptionId],
                    graceMs: 0,
                });

            // Assert
            await expect(act()).rejects.toThrow("Simulated gathering failure");
            const watermarkAfter = await getLastDigestRunWatermark();
            expect(watermarkAfter?.getTime()).toBe(watermarkBefore?.getTime());
        });

        it("throws and leaves the watermark untouched when enqueuing fails", async () => {
            // Arrange
            const primingAsOf = await primeWatermark();
            await createConcedentOfficer({
                organizationName: uniqueName("Digest Concedent Org"),
                concedentName: uniqueName("Digest Concedent"),
            });
            const concessionName = uniqueName("Digest Shared Concession");
            await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("PN"),
                publishedAt: new Date(primingAsOf.getTime() + 10),
            });
            const email = uniqueEmail("digest-atomic-subscriber");
            await subscribeAndConfirmToNewProcedures({
                email,
                filters: { concessionName },
            });
            const subscriptionId = await subscriptionIdFor(email);
            const watermarkBefore = await getLastDigestRunWatermark();
            enqueueSubscriptionDigestEmailsMock.mockRejectedValueOnce(
                new Error("Simulated enqueue failure"),
            );

            // Act
            const act = () =>
                runSubscriptionDigest({
                    asOf: new Date(),
                    subscriptionIds: [subscriptionId],
                    graceMs: 0,
                });

            // Assert
            await expect(act()).rejects.toThrow("Simulated enqueue failure");
            const watermarkAfter = await getLastDigestRunWatermark();
            expect(watermarkAfter?.getTime()).toBe(watermarkBefore?.getTime());
        });
    });
});
