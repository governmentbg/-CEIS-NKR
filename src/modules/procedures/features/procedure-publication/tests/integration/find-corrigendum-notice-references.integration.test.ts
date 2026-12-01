import { describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { findCorrigendumNoticeReferences } from "../../application/find-corrigendum-notice-references/find-corrigendum-notice-references";
import {
    openPublishedProcedure,
    stateGazetteIssue,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

async function findLotId(procedureId: string): Promise<string | null> {
    const procedure = await prisma.procedure.findUniqueOrThrow({
        where: { id: procedureId },
        select: { batch: { select: { publicationNumber: true } } },
    });

    return procedure.batch?.publicationNumber ?? null;
}

describe("findCorrigendumNoticeReferences", () => {
    describe("success", () => {
        it("gives a corrigendum of a corrigendum the Lot ID and Gazette issue of the concession notice", async () => {
            // Arrange
            const notice = await openPublishedProcedure();
            const answers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    notice.publicationFormId,
                );

            if (!answers) {
                throw new Error("Expected the published notice's answers.");
            }

            const first =
                await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                    {
                        procedureId: notice.procedureId,
                        correctsPublicationId: notice.procedurePublicationId,
                        noticeIdentifier: "first-corrigendum",
                        answers,
                    },
                );
            const second =
                await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                    {
                        procedureId: notice.procedureId,
                        correctsPublicationId: first.id,
                        noticeIdentifier: "second-corrigendum",
                        answers,
                    },
                );
            const lotId = await findLotId(notice.procedureId);

            // Act
            const references = await findCorrigendumNoticeReferences([
                second.publicationFormId,
            ]);

            // Assert
            expect(lotId).not.toBeNull();
            expect(references).toEqual([
                {
                    publicationFormId: second.publicationFormId,
                    lotId,
                    noticeStateGazetteIssueNumber: stateGazetteIssue.number,
                    noticeStateGazetteIssueDate: stateGazetteIssue.date,
                    correctionNoticeFileName: "Обявление за поправка.pdf",
                    consolidatedVersionFileName:
                        "Консолидирана версия на обявление за поправка.pdf",
                },
            ]);
        });

        it("leaves out a form published as the concession notice", async () => {
            // Arrange
            const notice = await openPublishedProcedure();

            // Act
            const references = await findCorrigendumNoticeReferences([
                notice.publicationFormId,
            ]);

            // Assert
            expect(references).toEqual([]);
        });
    });
});
