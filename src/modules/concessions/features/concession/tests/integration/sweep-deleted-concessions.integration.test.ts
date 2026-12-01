import { describe, expect, it } from "vitest";

import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";

import {
    attachConcessionDocument,
    createOfficerWithSpecialLawConcession,
    saveConcessionSubcontractingLists,
} from "../../../../tests/integration/concession-initial-data-factory";
import { concessionDocumentTestingRepository } from "../../../concession-documents/tests/integration/concession-document-testing-repository";
import { createConcessionPublicationAction } from "../../../concession-publication/application/create-concession-publication/create-concession-publication.action";
import { concessionPublicationReadOnlyRepository } from "../../../concession-publication/infrastructure/concession-publication-read-only-repository";
import { createConcessionSubcontractingContractAction } from "../../../concession-subcontractors/application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import { ConcessionSubcontractingContractStatus } from "../../../concession-subcontractors/domain/concession-subcontracting-contract-status";
import { deleteConcessionAction } from "../../application/delete-concession/delete-concession.action";
import {
    hardDeleteEligibleConcession,
    sweepDeletedConcessions,
} from "../../application/sweep-deleted-concessions/sweep-deleted-concessions";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

describe("sweepDeletedConcessions", () => {
    describe("success", () => {
        it("hard-deletes a soft-deleted draft past its retention window, along with its documents", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await attachConcessionDocument({ concessionId });
            expectSuccessResult(await deleteConcessionAction({ concessionId }));
            await concessionTestingRepository.setDeletedAt(
                concessionId,
                thirtyOneDaysAgo,
            );

            // Act
            const summary = await sweepDeletedConcessions();

            // Assert
            expect(summary.hardDeletedCount).toBeGreaterThanOrEqual(1);
            expect(
                await concessionRepository.findById(concessionId),
            ).toBeNull();
            expect(
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                ),
            ).toEqual([]);
        });

        it("hard-deletes a soft-deleted draft past its retention window, along with its in-progress award notice", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            expectSuccessResult(
                await createConcessionPublicationAction({ concessionId }),
            );
            expectSuccessResult(await deleteConcessionAction({ concessionId }));
            await concessionTestingRepository.setDeletedAt(
                concessionId,
                thirtyOneDaysAgo,
            );

            // Act
            const summary = await sweepDeletedConcessions();

            // Assert
            expect(summary.hardDeletedCount).toBeGreaterThanOrEqual(1);
            expect(
                await concessionRepository.findById(concessionId),
            ).toBeNull();
            expect(
                await concessionPublicationReadOnlyRepository.findAllByConcessionId(
                    concessionId,
                ),
            ).toEqual([]);
        });

        it("hard-deletes a soft-deleted draft past its retention window, along with its subcontracting data and contracts", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: ["Строителство"],
            });
            expectSuccessResult(
                await createConcessionSubcontractingContractAction({
                    concessionId,
                    status: ConcessionSubcontractingContractStatus.Active,
                    contractNumber: "СП-1",
                    signedDate: new Date("2026-01-01T00:00:00.000Z"),
                    providedToConcedentDate: new Date(
                        "2026-01-05T00:00:00.000Z",
                    ),
                    effectiveDate: new Date("2026-01-10T00:00:00.000Z"),
                    termInMonths: 24,
                    subcontractorName: "Подизпълнител",
                    subcontractorCountryCode: "BGR",
                    subcontractorRegister: null,
                    subcontractorRegistrationNumber: null,
                    subcontractorNamedInApplication: null,
                    activityIds: [...activityIds],
                }),
            );
            expectSuccessResult(await deleteConcessionAction({ concessionId }));
            await concessionTestingRepository.setDeletedAt(
                concessionId,
                thirtyOneDaysAgo,
            );

            // Act
            const summary = await sweepDeletedConcessions();

            // Assert
            expect(summary.hardDeletedCount).toBeGreaterThanOrEqual(1);
            expect(
                await concessionRepository.findById(concessionId),
            ).toBeNull();
            expect(
                await prisma.concessionSubcontracting.count({
                    where: { concessionId },
                }),
            ).toBe(0);
            expect(
                await prisma.concessionSubcontractingContract.count({
                    where: { concessionId },
                }),
            ).toBe(0);
        });

        it("leaves a soft-deleted draft that has not reached its retention window yet", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            expectSuccessResult(await deleteConcessionAction({ concessionId }));

            // Act
            await sweepDeletedConcessions();

            // Assert
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession).not.toBeNull();
            expect(concession?.status).toBe(ConcessionStatus.Deleted);
        });
    });

    describe("failure", () => {
        // The row lock and recheck this guards: `findDeletedBefore`'s snapshot
        // said Deleted, but the row moved before this row's turn came, and the
        // document attached below must survive right along with it.
        it("leaves a restored draft's documents intact instead of orphaning them", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await attachConcessionDocument({ concessionId });
            expectSuccessResult(await deleteConcessionAction({ concessionId }));
            await concessionTestingRepository.setDeletedAt(
                concessionId,
                thirtyOneDaysAgo,
            );
            await prisma.concession.update({
                where: { id: concessionId },
                data: { status: ConcessionStatus.Draft, deletedAt: null },
            });

            // Act
            const deleted = await hardDeleteEligibleConcession(concessionId);

            // Assert
            expect(deleted).toBe(false);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(
                await concessionDocumentTestingRepository.findByConcessionId(
                    concessionId,
                ),
            ).not.toEqual([]);
        });
    });
});
