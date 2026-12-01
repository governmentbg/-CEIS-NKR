import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";
import {
    attachRequiredProcedureDocuments,
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { procedureDocumentTestingRepository } from "../../../procedure-documents/tests/integration/procedure-document-testing-repository";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import { procedurePublicationReadOnlyRepository } from "../../../procedure-publication/infrastructure/procedure-publication-read-only-repository";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { deleteProcedureAction } from "../../application/delete-procedure/delete-procedure.action";
import {
    hardDeleteEligibleProcedure,
    sweepDeletedProcedures,
} from "../../application/sweep-deleted-procedures/sweep-deleted-procedures";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import { procedureTestingRepository } from "./procedure-testing-repository";

const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

async function createDraftProcedure(
    label: string,
    jointConcedentOrganizationIds: string[] = [],
): Promise<{
    readonly procedureId: string;
}> {
    const { concedentId } = await createConcedent({
        organizationName: uniqueName(`Sweep ${label} Municipality`),
        concedentName: uniqueName(`Sweep ${label} Concedent`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedentId);
    const createResult = await createProcedureAction({
        concessionName: uniqueName(`Sweep ${label} Procedure`),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds,
    });
    expectSuccessResult(createResult);

    return { procedureId: createResult.value.procedureId };
}

describe("sweepDeletedProcedures", () => {
    describe("success", () => {
        it("hard-deletes a soft-deleted draft past its retention window, along with its documents and opening decision, auditing every removed row", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("PastWindow");
            await attachRequiredProcedureDocuments(procedureId);
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );
            const [documents, openingDecision] = await Promise.all([
                procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                ),
                openingDecisionTestingRepository.findByProcedureId(procedureId),
            ]);
            if (!openingDecision) {
                throw new Error("Expected the procedure's opening decision.");
            }
            const documentIds = documents.map((document) => document.id);
            const entryIds = (
                await Promise.all(
                    documentIds.map((documentId) =>
                        procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                            documentId,
                        ),
                    ),
                )
            )
                .flat()
                .map((entry) => entry.id);

            // Act
            const summary = await sweepDeletedProcedures();

            // Assert
            expect(summary.hardDeletedCount).toBeGreaterThanOrEqual(1);
            expect(await procedureRepository.findById(procedureId)).toBeNull();
            expect(
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                ),
            ).toEqual([]);
            expect(
                await openingDecisionTestingRepository.findByProcedureId(
                    procedureId,
                ),
            ).toBeNull();
            expect(
                (
                    await auditTestingRepository.findDeletedEntityIds(
                        "ProcedureDocument",
                        documentIds,
                    )
                ).sort(),
            ).toEqual([...documentIds].sort());
            expect(
                (
                    await auditTestingRepository.findDeletedEntityIds(
                        "ProcedureDocumentEntry",
                        entryIds,
                    )
                ).sort(),
            ).toEqual([...entryIds].sort());
            expect(
                await auditTestingRepository.findDeletedEntityIds(
                    "OpeningDecision",
                    [openingDecision.id],
                ),
            ).toEqual([openingDecision.id]);
        });

        it("hard-deletes a soft-deleted draft past its retention window, along with its in-progress publication", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("Publication");
            expectSuccessResult(
                await createProcedurePublicationAction({ procedureId }),
            );
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );

            // Act
            const summary = await sweepDeletedProcedures();

            // Assert
            expect(summary.hardDeletedCount).toBeGreaterThanOrEqual(1);
            expect(await procedureRepository.findById(procedureId)).toBeNull();
            expect(
                await procedurePublicationReadOnlyRepository.findAllByProcedureId(
                    procedureId,
                ),
            ).toEqual([]);
        });

        it("hard-deletes a soft-deleted migrated draft along with the open registry file it alone held", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("OrphanBatch");
            await procedureTestingRepository.stampMigrated(procedureId);
            const { batchId } =
                await procedureTestingRepository.linkToNewOpenBatch(
                    procedureId,
                );
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );

            // Act
            const deleted = await hardDeleteEligibleProcedure(procedureId);

            // Assert
            expect(deleted).toBe(true);
            expect(await procedureRepository.findById(procedureId)).toBeNull();
            expect(
                await procedureTestingRepository.findBatchById(batchId),
            ).toBeNull();
            expect(
                await auditTestingRepository.findDeletedEntityIds(
                    "ProcedureBatch",
                    [batchId],
                ),
            ).toEqual([batchId]);
        });

        it("hard-deletes a soft-deleted draft that is not entered in any registry file", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("NoBatch");
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );

            // Act
            const deleted = await hardDeleteEligibleProcedure(procedureId);

            // Assert
            expect(deleted).toBe(true);
            expect(await procedureRepository.findById(procedureId)).toBeNull();
        });

        it("hard-deletes a soft-deleted joint draft along with its joint concedents", async () => {
            // Arrange
            const firstPartner = await createConcedent({
                organizationName: uniqueName("Sweep JointFirst Org"),
                concedentName: uniqueName("Sweep JointFirst Concedent"),
            });
            const secondPartner = await createConcedent({
                organizationName: uniqueName("Sweep JointSecond Org"),
                concedentName: uniqueName("Sweep JointSecond Concedent"),
            });
            const { procedureId } = await createDraftProcedure("Joint", [
                firstPartner.organizationId,
                secondPartner.organizationId,
            ]);
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );

            // Act
            const deleted = await hardDeleteEligibleProcedure(procedureId);

            // Assert
            expect(deleted).toBe(true);
            expect(await procedureRepository.findById(procedureId)).toBeNull();
            expect(
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    procedureId,
                ),
            ).toEqual([]);
        });

        it("leaves a soft-deleted draft that has not reached its retention window yet", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("WithinWindow");
            expectSuccessResult(await deleteProcedureAction({ procedureId }));

            // Act
            await sweepDeletedProcedures();

            // Assert
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure).not.toBeNull();
            expect(procedure?.status).toBe(ProcedureStatus.Deleted);
        });
    });

    describe("failure", () => {
        it("keeps the registry file of a deleted repeat draft, which still holds the terminated original", async () => {
            // Arrange
            const { procedureId: repeatId } =
                await createDraftProcedure("RepeatBatch");
            const originalResult = await createProcedureAction({
                concessionName: uniqueName("Sweep RepeatBatch Original"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(originalResult);
            const originalId = originalResult.value.procedureId;
            const { batchId } =
                await procedureTestingRepository.linkToNewOpenBatch(originalId);
            await procedureTestingRepository.setLifecycleDate(
                originalId,
                ProcedureStatus.Terminated,
                {},
            );
            await procedureTestingRepository.linkToBatch(repeatId, batchId);
            expectSuccessResult(
                await deleteProcedureAction({ procedureId: repeatId }),
            );
            await procedureTestingRepository.setDeletedAt(
                repeatId,
                thirtyOneDaysAgo,
            );

            // Act
            const deleted = await hardDeleteEligibleProcedure(repeatId);

            // Assert
            expect(deleted).toBe(true);
            expect(await procedureRepository.findById(repeatId)).toBeNull();
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.status).toBe(ProcedureBatchStatus.Open);
            expect(
                (await procedureTestingRepository.findById(originalId))
                    ?.batchId,
            ).toBe(batchId);
        });

        // The row lock and recheck this guards: `findDeletedBefore`'s snapshot
        // said Deleted, but the row moved before this row's turn came, and the
        // documents attached below must survive right along with it.
        it("leaves a restored draft's documents intact instead of orphaning them", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("Restored");
            await attachRequiredProcedureDocuments(procedureId);
            expectSuccessResult(await deleteProcedureAction({ procedureId }));
            await procedureTestingRepository.setDeletedAt(
                procedureId,
                thirtyOneDaysAgo,
            );
            await prisma.procedure.update({
                where: { id: procedureId },
                data: { status: ProcedureStatus.Draft, deletedAt: null },
            });

            // Act
            const deleted = await hardDeleteEligibleProcedure(procedureId);

            // Assert
            expect(deleted).toBe(false);
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
            expect(
                await procedureDocumentTestingRepository.findByProcedureId(
                    procedureId,
                ),
            ).not.toEqual([]);
        });
    });
});
