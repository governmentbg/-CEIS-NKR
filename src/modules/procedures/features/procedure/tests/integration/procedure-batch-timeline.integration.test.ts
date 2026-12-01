import { describe, expect, it } from "vitest";

import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import type {
    ProcedureBatchTimelineRow,
    ProcedureListQuery,
    ProcedureSortColumn,
} from "../../infrastructure/models/procedure-read-models";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { createProcedureForOfficer } from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";
import { publicProcedureTestingRepository } from "./public-procedure-testing-repository";

const originalNoticePublishedAt = new Date("2026-05-04T09:00:00.000Z");
const repeatNoticePublishedAt = new Date("2026-08-03T09:00:00.000Z");

type BatchWithDraftRepeat = {
    readonly organizationId: string;
    readonly originalId: string;
    readonly originalName: string;
    readonly repeatId: string;
};

// An original whose concession notice is published, terminated by a signed
// decision that opens a repeat, so the file holds the original and the repeat
// draft the termination created.
async function createBatchWithDraftRepeat(
    label: string,
): Promise<BatchWithDraftRepeat> {
    const originalName = uniqueName(`Timeline ${label} Concession`);
    const live = await createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`Timeline ${label} Muni`),
        concedentName: uniqueName(`Timeline ${label} Concedent`),
        concessionName: originalName,
        withCompleteBasicData: true,
    });
    await publicProcedureTestingRepository.createPublishedNoticeForProcedure(
        live.procedureId,
        originalNoticePublishedAt,
    );
    await reachSigned(live.terminationDecisionId, {
        terminationDecisionType:
            TerminationDecisionType.TerminateAndRepeatProcedure,
        repeatProcedureConditionType:
            RepeatProcedureConditionType.SameConditionsExceptDeadlines,
    });
    const terminateResult = await terminateProcedureAction({
        procedureId: live.procedureId,
    });
    expectSuccessResult(terminateResult);
    const repeatId = terminateResult.value.repeatProcedureId;
    if (!repeatId) {
        throw new Error("Expected the termination to create a repeat.");
    }

    return {
        organizationId: live.organizationId,
        originalId: live.procedureId,
        originalName,
        repeatId,
    };
}

async function publishRepeat(repeatId: string): Promise<void> {
    await publicProcedureTestingRepository.createPublishedNoticeForProcedure(
        repeatId,
        repeatNoticePublishedAt,
    );
    await procedureTestingRepository.setStatusAndSubmissionDeadline(
        repeatId,
        ProcedureStatus.Open,
        null,
    );
}

async function findCreatedAt(procedureId: string): Promise<Date> {
    const procedure = await procedureTestingRepository.findById(procedureId);
    if (!procedure) {
        throw new Error(`Expected procedure ${procedureId} to exist.`);
    }

    return procedure.createdAt;
}

async function buildExpectedTimeline(
    batch: BatchWithDraftRepeat,
): Promise<ProcedureBatchTimelineRow[]> {
    const [originalCreatedAt, repeatCreatedAt] = await Promise.all([
        findCreatedAt(batch.originalId),
        findCreatedAt(batch.repeatId),
    ]);

    return [
        {
            id: batch.originalId,
            repeatOfProcedureId: null,
            status: ProcedureStatus.Terminated,
            createdAt: originalCreatedAt,
            noticePublishedAt: originalNoticePublishedAt,
        },
        {
            id: batch.repeatId,
            repeatOfProcedureId: batch.originalId,
            status: ProcedureStatus.Draft,
            createdAt: repeatCreatedAt,
            noticePublishedAt: null,
        },
    ];
}

function buildQuery(organizationId: string): ProcedureListQuery {
    const base: ListQueryParams<ProcedureSortColumn> = {
        page: 1,
        pageSize: 20,
        order: "asc",
    };

    return { ...base, concedentOrganizationId: organizationId };
}

describe("procedureReadOnlyRepository.findAll", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("lists the registry file's procedures oldest first, with their dates, on every row of the file", async () => {
            // Arrange
            const batch = await createBatchWithDraftRepeat("List");
            const expectedTimeline = await buildExpectedTimeline(batch);

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(batch.organizationId),
            );

            // Assert
            const timelines = new Map(
                result.items.map((item) => [item.id, item.batchProcedures]),
            );
            expect(timelines.get(batch.originalId)).toEqual(expectedTimeline);
            expect(timelines.get(batch.repeatId)).toEqual(expectedTimeline);
        });

        it("leaves the timeline empty for a draft that has no registry file yet", async () => {
            // Arrange
            const batch = await createBatchWithDraftRepeat("NoFile");
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Timeline Fresh Draft"),
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(batch.organizationId),
            );

            // Assert
            expect(
                result.items.find((item) => item.id === procedureId)
                    ?.batchProcedures,
            ).toEqual([]);
        });
    });
});

describe("procedureBatchReadOnlyRepository.findViewByProcedureId", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("lists the file's procedures oldest first with their kind and both dates", async () => {
            // Arrange
            const batch = await createBatchWithDraftRepeat("View");
            const [originalRow, repeatRow] = await buildExpectedTimeline(batch);

            // Act
            const view =
                await procedureBatchReadOnlyRepository.findViewByProcedureId(
                    batch.repeatId,
                );

            // Assert
            expect(view?.procedures).toEqual([
                { ...originalRow, concessionName: batch.originalName },
                { ...repeatRow, concessionName: expect.any(String) },
            ]);
        });
    });
});

describe("procedureReadOnlyRepository.findAllForPublicMap", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("leaves a repeat still in draft out of its original's file", async () => {
            // Arrange
            const batch = await createBatchWithDraftRepeat("MapDraft");

            // Act
            const pins =
                await procedureReadOnlyRepository.findAllForPublicMap();

            // Assert
            expect(
                pins.find((pin) => pin.id === batch.originalId)
                    ?.batchProcedures,
            ).toEqual([{ id: batch.originalId, repeatOfProcedureId: null }]);
        });

        it("lists a published repeat after its original", async () => {
            // Arrange
            const batch = await createBatchWithDraftRepeat("MapRepeat");
            await publishRepeat(batch.repeatId);

            // Act
            const pins =
                await procedureReadOnlyRepository.findAllForPublicMap();

            // Assert
            expect(
                pins.find((pin) => pin.id === batch.originalId)
                    ?.batchProcedures,
            ).toEqual([
                { id: batch.originalId, repeatOfProcedureId: null },
                {
                    id: batch.repeatId,
                    repeatOfProcedureId: batch.originalId,
                },
            ]);
        });
    });
});
