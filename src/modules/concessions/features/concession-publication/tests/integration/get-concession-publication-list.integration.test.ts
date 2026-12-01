import { describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { getConcessionPublicationList } from "../../application/get-concession-publication-list/get-concession-publication-list";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    confirmZkGazettePublication,
    createSubmittedZkConcession,
    deliverPublishedEvents,
    stateGazetteIssue,
} from "./zk-gazette-publication-fixture";

async function listAwardNotice(concessionId: string) {
    const result = await getConcessionPublicationList(concessionId);
    expectSuccessResult(result);

    const awardNotice = result.value.publications.find(
        (publication) =>
            publication.kind === ConcessionPublicationKind.AwardNotice,
    );
    if (!awardNotice) {
        throw new Error("Expected the concession to list its award notice.");
    }

    return awardNotice;
}

describe("getConcessionPublicationList", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("reports the publication date and the Държавен вестник issue of a below-threshold ЗК award notice once the officer confirms it, and neither while it waits", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession("ListGazette");
            const awaiting = await listAwardNotice(concessionId);

            // Act
            await confirmZkGazettePublication({ concessionPublicationId });
            await deliverPublishedEvents(publicationFormId);
            const confirmed = await listAwardNotice(concessionId);

            // Assert
            expect(awaiting).toMatchObject({
                concessionPublicationId,
                status: PublicationFormStatus.Submitted,
                publishedAt: null,
                stateGazetteIssue: null,
                publicationNumber: null,
            });
            expect(confirmed).toMatchObject({
                concessionPublicationId,
                status: PublicationFormStatus.Published,
                stateGazetteIssue: {
                    issueNumber: stateGazetteIssue.number,
                    issueDate: stateGazetteIssue.date,
                },
            });
            expect(confirmed.publishedAt).not.toBeNull();
            // No Bulgarian provider ever returns a publication number
            // (docs/adr/0013-concession-amendment-publication-forms.md), so the
            // list surfaces the register's own minted placeholder instead of a
            // permanently blank column.
            expect(confirmed.publicationNumber).toMatch(/^F-\d{6,}$/);
        });

        it("reports a migrated award notice with no section to open and no stored PDF", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession("ListMigrated");
            await confirmZkGazettePublication({ concessionPublicationId });
            await deliverPublishedEvents(publicationFormId);
            await prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { isMigrated: true },
            });

            // Act
            const awardNotice = await listAwardNotice(concessionId);

            // Assert
            expect(awardNotice).toMatchObject({
                concessionPublicationId,
                isMigrated: true,
                hasDocument: false,
                firstSectionId: null,
            });
        });

        it("reports a registry award notice as not migrated with a section to open", async () => {
            // Arrange
            const { concessionId } =
                await createSubmittedZkConcession("ListRegistry");

            // Act
            const awardNotice = await listAwardNotice(concessionId);

            // Assert
            expect(awardNotice.isMigrated).toBe(false);
            expect(awardNotice.firstSectionId).not.toBeNull();
        });

        it("withholds the create affordance once the concession owns its award notice", async () => {
            // Arrange
            const { concessionId } = await createSubmittedZkConcession(
                "ListCreateAffordance",
            );

            // Act
            const result = await getConcessionPublicationList(concessionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateNotice).toBe(false);
        });
    });
});
