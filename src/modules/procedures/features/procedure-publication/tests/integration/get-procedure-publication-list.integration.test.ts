import { describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import { getProcedurePublicationList } from "../../application/get-procedure-publication-list/get-procedure-publication-list";
import {
    confirmStateGazettePublication,
    createPublicationAwaitingConfirmation,
    stateGazetteIssue,
} from "./bgp001-publication-fixture";

describe("getProcedurePublicationList for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("returns the publication date and the Държавен вестник issue on the notice once the officer has confirmed it", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);

            // Act
            const list = await getProcedurePublicationList(
                publication.procedureId,
            );

            // Assert
            expectSuccessResult(list);
            expect(list.value.publications).toHaveLength(1);
            const [notice] = list.value.publications;
            expect(notice?.procedurePublicationId).toBe(
                publication.procedurePublicationId,
            );
            expect(notice?.publishedAt).toBeInstanceOf(Date);
            expect(notice?.stateGazetteIssue).toEqual({
                issueNumber: stateGazetteIssue.number,
                issueDate: stateGazetteIssue.date,
            });
        });

        it("returns neither a publication date nor an issue while the notice still awaits the officer's confirmation", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const list = await getProcedurePublicationList(
                publication.procedureId,
            );

            // Assert
            expectSuccessResult(list);
            const [notice] = list.value.publications;
            expect(notice?.procedurePublicationId).toBe(
                publication.procedurePublicationId,
            );
            expect(notice?.publishedAt).toBeNull();
            expect(notice?.stateGazetteIssue).toBeNull();
        });

        it("returns a migrated notice with no section to open and no stored PDF", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            await confirmStateGazettePublication(publication);
            await prisma.publicationForm.update({
                where: { id: publication.publicationFormId },
                data: { isMigrated: true },
            });

            // Act
            const list = await getProcedurePublicationList(
                publication.procedureId,
            );

            // Assert
            expectSuccessResult(list);
            expect(list.value.publications).toMatchObject([
                {
                    procedurePublicationId: publication.procedurePublicationId,
                    isMigrated: true,
                    hasDocument: false,
                    firstSectionId: null,
                },
            ]);
        });

        it("returns a registry notice as not migrated with a section to open", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const list = await getProcedurePublicationList(
                publication.procedureId,
            );

            // Assert
            expectSuccessResult(list);
            const [notice] = list.value.publications;
            expect(notice?.isMigrated).toBe(false);
            expect(notice?.firstSectionId).not.toBeNull();
        });
    });
});
