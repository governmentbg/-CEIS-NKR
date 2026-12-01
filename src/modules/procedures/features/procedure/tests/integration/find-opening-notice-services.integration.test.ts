import { describe, expect, it } from "vitest";

import { cpvCodes } from "@/building-blocks/domain/nomenclatures";
import { prisma } from "@/building-blocks/infrastructure/database";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";

import { openPublishedProcedure } from "../../../procedure-publication/tests/integration/bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "../../../procedure-publication/tests/integration/procedure-publication-testing-repository";
import { findOpeningNoticeServices } from "../../application/get-procedure-concession-seed/find-opening-notice-services";

describe("findOpeningNoticeServices", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("reads the services of a published national opening notice", async () => {
            // Arrange
            const { procedureId } = await openPublishedProcedure();
            const filledCpvCode = cpvCodes.all[0].id;
            const filledPriceEur = 1;

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([
                {
                    name: expect.any(String),
                    cpvCode: filledCpvCode,
                    priceEur: filledPriceEur,
                },
            ]);
        });

        it("reads the imported services of a migrated opening notice, which was never submitted to the registry", async () => {
            // Arrange
            const { procedureId, publicationFormId } =
                await openPublishedProcedure();
            await prisma.publicationFormSubmission.deleteMany({
                where: { publicationFormId },
            });
            await prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { isMigrated: true },
            });

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([
                {
                    name: expect.any(String),
                    cpvCode: cpvCodes.all[0].id,
                    priceEur: 1,
                },
            ]);
        });

        it("reads the services of a migrated corrigendum dated before the notice it corrects", async () => {
            // Arrange
            const notice = await openPublishedProcedure();
            await procedurePublicationTestingRepository.stampMigratedNotice(
                notice,
            );
            const noticeAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    notice.publicationFormId,
                );
            const noticeLink =
                await procedurePublicationTestingRepository.findLinkById(
                    notice.procedurePublicationId,
                );
            if (!noticeAnswers || !noticeLink?.publishedAt) {
                throw new Error("Expected the published notice.");
            }
            const correctedPriceEur = 2;
            const daysBeforeNotice = 16;
            await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                {
                    procedureId: notice.procedureId,
                    correctsPublicationId: notice.procedurePublicationId,
                    noticeIdentifier: "legacy-corrigendum",
                    answers: {
                        ...noticeAnswers,
                        values: {
                            ...noticeAnswers.values,
                            [answerKey(
                                "mainServicesEstimatedPrices.estimatedPriceEurExclVat",
                                "0.0",
                            )]: String(correctedPriceEur),
                        },
                    },
                    publishedAt: new Date(
                        noticeLink.publishedAt.getTime() -
                            daysBeforeNotice * 24 * 60 * 60 * 1000,
                    ),
                    isMigrated: true,
                },
            );

            // Act
            const services = await findOpeningNoticeServices(
                notice.procedureId,
            );

            // Assert
            expect(services).toEqual([
                {
                    name: expect.any(String),
                    cpvCode: cpvCodes.all[0].id,
                    priceEur: correctedPriceEur,
                },
            ]);
        });

        it("reads the notice's services while a published corrigendum still waits on another procedure for its apply-back", async () => {
            // Arrange
            const notice = await openPublishedProcedure();
            const amendmentCopy = await openPublishedProcedure();
            const noticeAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    notice.publicationFormId,
                );
            if (!noticeAnswers) {
                throw new Error("Expected the published notice's answers.");
            }
            const noticePriceEur = 1;
            await procedurePublicationTestingRepository.insertPublishedCorrigendum(
                {
                    procedureId: amendmentCopy.procedureId,
                    correctsPublicationId: notice.procedurePublicationId,
                    noticeIdentifier: "pending-apply-back",
                    answers: noticeAnswers,
                },
            );

            // Act
            const services = await findOpeningNoticeServices(
                notice.procedureId,
            );

            // Assert
            expect(services).toEqual([
                {
                    name: expect.any(String),
                    cpvCode: cpvCodes.all[0].id,
                    priceEur: noticePriceEur,
                },
            ]);
        });
    });
});
