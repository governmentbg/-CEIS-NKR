import { describe, expect, it } from "vitest";

import {
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
    createRepeatOfPublishedProcedure,
} from "@/tests/integration/public-procedure-register-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { PublicProcedureStatus } from "../../domain/public-procedure-register-query";
import { publicProcedureRegisterReadOnlyRepository } from "../../infrastructure/public-procedure-register-read-only-repository";

const originalNoticePublishedAt = new Date("2024-01-10T10:00:00.000Z");
const terminationDecisionDate = new Date("2024-02-01T10:00:00.000Z");
const repeatNoticePublishedAt = new Date("2024-03-10T10:00:00.000Z");

// An original whose registry file gained a repeat; the repeat is published only
// when a notice date is given.
async function createOriginalWithRepeat(
    label: string,
    repeatNoticePublishedAt: Date | null,
) {
    await createConcedentOfficer({
        organizationName: uniqueName(`Timeline ${label} Municipality`),
        concedentName: uniqueName(`Timeline ${label} Concedent`),
    });
    const publicationNumber = uniqueName("160");
    const { procedureId: originalId } =
        await createPublishedProcedureForOfficer({
            concessionName: uniqueName(`Timeline ${label} Original`),
            publicationNumber,
            publishedAt: originalNoticePublishedAt,
        });
    const { procedureId: repeatId } = await createRepeatOfPublishedProcedure({
        originalProcedureId: originalId,
        concessionName: uniqueName(`Timeline ${label} Repeat`),
        terminationDecisionDate,
        noticePublishedAt: repeatNoticePublishedAt,
    });

    return { publicationNumber, originalId, repeatId };
}

async function findBatchTimelines(publicationNumber: string) {
    const result = await publicProcedureRegisterReadOnlyRepository.findAll({
        page: 1,
        pageSize: 20,
        order: "asc",
        publicationNumber,
    });

    return new Map(result.items.map((item) => [item.id, item.batchProcedures]));
}

describe("publicProcedureRegisterReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("lists the registry file's published procedures oldest first on each of its rows", async () => {
            // Arrange
            const { publicationNumber, originalId, repeatId } =
                await createOriginalWithRepeat(
                    "Published",
                    repeatNoticePublishedAt,
                );
            const expectedTimeline = [
                {
                    id: originalId,
                    repeatOfProcedureId: null,
                    status: PublicProcedureStatus.Terminated,
                    noticePublishedAt: originalNoticePublishedAt,
                },
                {
                    id: repeatId,
                    repeatOfProcedureId: originalId,
                    status: PublicProcedureStatus.Open,
                    noticePublishedAt: repeatNoticePublishedAt,
                },
            ];

            // Act
            const timelines = await findBatchTimelines(publicationNumber);

            // Assert
            expect(timelines.get(originalId)).toEqual(expectedTimeline);
            expect(timelines.get(repeatId)).toEqual(expectedTimeline);
        });

        it("leaves a repeat still in draft out of its original's timeline", async () => {
            // Arrange
            const { publicationNumber, originalId } =
                await createOriginalWithRepeat("Draft", null);

            // Act
            const timelines = await findBatchTimelines(publicationNumber);

            // Assert
            expect(
                timelines.get(originalId)?.map((procedure) => procedure.id),
            ).toEqual([originalId]);
        });
    });
});
