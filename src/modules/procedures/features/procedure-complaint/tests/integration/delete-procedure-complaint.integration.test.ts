import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { deleteProcedureComplaintAction } from "../../application/delete-procedure-complaint/delete-procedure-complaint.action";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";
import {
    createDraftProcedureComplaint,
    createFilledProcedureComplaint,
    createPublishedProcedureComplaint,
    signInAsOtherConcedentOfficer,
} from "./procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "./procedure-complaint-testing-repository";

describe("deleteProcedureComplaintAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("removes a draft complaint and frees the procedure for a new one", async () => {
            // Arrange
            const { procedureId, procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "DeleteComplaint Success",
                });

            // Act
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted).toBeNull();
            const remaining =
                await procedureComplaintTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(remaining).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects deleting a filled complaint and keeps the row", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createFilledProcedureComplaint({
                    namePrefix: "DeleteComplaint Filled",
                });

            // Act
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDeleteRequiresDraft,
            );
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Filled);
        });

        it("rejects deleting a published complaint", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "DeleteComplaint Published",
                });

            // Act
            const result = await deleteProcedureComplaintAction({
                procedureComplaintId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Published);
        });

        it("throws for an unknown complaint", async () => {
            // Arrange
            await createDraftProcedureComplaint({
                namePrefix: "DeleteComplaint Unknown",
            });
            const unknownProcedureComplaintId = createUuid();

            // Act & Assert
            await expect(
                deleteProcedureComplaintAction({
                    procedureComplaintId: unknownProcedureComplaintId,
                }),
            ).rejects.toThrow();
        });

        it("forbids an officer of another organization and keeps the complaint", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "DeleteComplaint CrossOrg",
                });
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                deleteProcedureComplaintAction({ procedureComplaintId }),
            ).rejects.toThrow();
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
        });
    });
});
