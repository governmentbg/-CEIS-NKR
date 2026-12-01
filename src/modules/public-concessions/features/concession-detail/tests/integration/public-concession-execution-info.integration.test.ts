import { describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    createConcessionOfficer,
    createRegisteredConcession,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { attachConcessionExecutionInfo } from "../../../../../concessions/tests/integration/concession-initial-data-factory";
import { publicConcessionDetailReadOnlyRepository } from "../../infrastructure/public-concession-detail-read-only-repository";

const openedAt = new Date("2024-05-01T10:00:00.000Z");
const earlierPublishedAt = new Date("2025-02-01T10:00:00.000Z");
const laterPublishedAt = new Date("2026-02-01T10:00:00.000Z");

let sequence = 7000;

async function createPublicConcession(label: string): Promise<string> {
    sequence += 1;
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`PCEI ${label} Org`),
        concedentName: uniqueName(`PCEI ${label} Conc`),
    });
    const { concessionId } = await createRegisteredConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName(`Концесия ${label}`),
        openedAt,
        sequence,
    });

    return concessionId;
}

async function stampReportDocument(publicationFormId: string): Promise<void> {
    const { documentId } = await createPublicImageDocument({
        scopeId: publicationFormId,
    });
    await prisma.publicationForm.update({
        where: { id: publicationFormId },
        data: { exportedDocumentId: documentId },
    });
}

describe("publicConcessionDetailReadOnlyRepository.findPublishedExecutionInfosById", () => {
    describe("success", () => {
        it("lists published reports newest year first and says which carry a document", async () => {
            // Arrange
            const concessionId = await createPublicConcession("Listing");
            const older = await attachConcessionExecutionInfo({
                concessionId,
                reportingYear: 2024,
                status: PublicationFormStatus.Published,
                publishedAt: earlierPublishedAt,
            });
            const newer = await attachConcessionExecutionInfo({
                concessionId,
                reportingYear: 2025,
                status: PublicationFormStatus.Published,
                publishedAt: laterPublishedAt,
            });
            await stampReportDocument(newer.publicationFormId);

            // Act
            const executionInfos =
                await publicConcessionDetailReadOnlyRepository.findPublishedExecutionInfosById(
                    concessionId,
                );

            // Assert
            expect(executionInfos).toEqual([
                {
                    id: newer.executionInfoId,
                    reportingYear: 2025,
                    publishedAt: laterPublishedAt,
                    hasDocument: true,
                },
                {
                    id: older.executionInfoId,
                    reportingYear: 2024,
                    publishedAt: earlierPublishedAt,
                    hasDocument: false,
                },
            ]);
        });

        it("leaves an unpublished report out", async () => {
            // Arrange
            const concessionId = await createPublicConcession("Draft");
            await attachConcessionExecutionInfo({
                concessionId,
                reportingYear: 2025,
            });
            await attachConcessionExecutionInfo({
                concessionId,
                reportingYear: 2024,
                status: PublicationFormStatus.ReadyToSubmit,
            });

            // Act
            const executionInfos =
                await publicConcessionDetailReadOnlyRepository.findPublishedExecutionInfosById(
                    concessionId,
                );

            // Assert
            expect(executionInfos).toEqual([]);
        });

        it("leaves the reports of a concession that is not public out", async () => {
            // Arrange
            const concessionId = await createPublicConcession("Hidden");
            await attachConcessionExecutionInfo({
                concessionId,
                reportingYear: 2025,
                status: PublicationFormStatus.Published,
                publishedAt: laterPublishedAt,
            });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { status: "DRAFT", terminatedOn: null },
            });

            // Act
            const executionInfos =
                await publicConcessionDetailReadOnlyRepository.findPublishedExecutionInfosById(
                    concessionId,
                );

            // Assert
            expect(executionInfos).toEqual([]);
        });
    });
});
