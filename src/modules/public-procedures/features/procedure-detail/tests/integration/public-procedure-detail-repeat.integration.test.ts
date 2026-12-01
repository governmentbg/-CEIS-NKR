import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
    createRepeatOfPublishedProcedure,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { PublicProcedureStatus } from "../../../procedure-register";
import {
    PublicSignedDecisionKind,
    PublicTerminationDecisionType,
} from "../../domain/public-procedure-detail-query";
import { publicProcedureDetailReadOnlyRepository } from "../../infrastructure/public-procedure-detail-read-only-repository";

const originalNoticePublishedAt = new Date("2024-05-01T10:00:00.000Z");
const terminationDecisionDate = new Date("2024-06-01T10:00:00.000Z");
const repeatNoticePublishedAt = new Date("2024-07-01T10:00:00.000Z");
const signedStatus = "SIGNED";

async function createPublishedOriginal(label: string) {
    await createConcedentOfficer({
        organizationName: uniqueName(`Detail ${label} Municipality`),
        concedentName: uniqueName(`Detail ${label} Concedent`),
    });

    return await createPublishedProcedureForOfficer({
        concessionName: uniqueName(`Detail ${label} Original`),
        publicationNumber: uniqueName("170"),
        publishedAt: originalNoticePublishedAt,
    });
}

async function createPublishedRepeat(label: string) {
    const { procedureId: originalId } = await createPublishedOriginal(label);
    const { procedureId: repeatId, terminationDecisionId } =
        await createRepeatOfPublishedProcedure({
            originalProcedureId: originalId,
            concessionName: uniqueName(`Detail ${label} Repeat`),
            terminationDecisionDate,
            noticePublishedAt: repeatNoticePublishedAt,
        });

    return { originalId, repeatId, terminationDecisionId };
}

describe("publicProcedureDetailReadOnlyRepository.findDetailById", () => {
    describe("success", () => {
        it("opens a repeat's signed decisions with the decision that terminated its predecessor", async () => {
            // Arrange
            const { repeatId, terminationDecisionId } =
                await createPublishedRepeat("Repeat Opening");
            await publicProcedureTestingRepository.setOpeningDecisionOutcome(
                repeatId,
                {
                    status: signedStatus,
                    signedDocumentId: createUuid(),
                    decisionDate: repeatNoticePublishedAt,
                },
            );

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    repeatId,
                );

            // Assert
            expect(detail?.signedDecisions).toEqual([
                {
                    id: terminationDecisionId,
                    kind: PublicSignedDecisionKind.Termination,
                    decisionNumber: null,
                    decisionDate: terminationDecisionDate,
                    terminationDecisionType:
                        PublicTerminationDecisionType.TerminateAndRepeatProcedure,
                },
            ]);
        });

        it.each([
            PublicTerminationDecisionType.TerminateOnly,
            PublicTerminationDecisionType.TerminateAndNewProcedure,
        ])(
            "carries the type %s of a termination decision",
            async (terminationDecisionType) => {
                // Arrange
                const { procedureId } = await createPublishedOriginal(
                    `Termination ${terminationDecisionType}`,
                );
                await publicProcedureTestingRepository.createSignedTerminationDecision(
                    procedureId,
                    terminationDecisionDate,
                    createUuid(),
                    terminationDecisionType,
                );

                // Act
                const detail =
                    await publicProcedureDetailReadOnlyRepository.findDetailById(
                        procedureId,
                    );

                // Assert
                expect(
                    detail?.signedDecisions.map(
                        (decision) => decision.terminationDecisionType,
                    ),
                ).toEqual([terminationDecisionType]);
            },
        );

        it("lists the registry file's public procedures oldest first", async () => {
            // Arrange
            const { originalId, repeatId } =
                await createPublishedRepeat("Timeline");

            // Act
            const detail =
                await publicProcedureDetailReadOnlyRepository.findDetailById(
                    originalId,
                );

            // Assert
            expect(detail?.batchProcedures).toEqual([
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
            ]);
        });
    });
});
