import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createProcedureComplaintAction } from "../../application/create-procedure-complaint/create-procedure-complaint.action";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";
import {
    createDraftProcedureComplaint,
    createPublishedProcedure,
    signInAsOtherConcedentOfficer,
} from "./procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "./procedure-complaint-testing-repository";

describe("createProcedureComplaintAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("registers an empty draft complaint against a procedure open for submission", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "CreateComplaint Success",
            });

            // Act
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    result.value.procedureComplaintId,
                );
            expect(persisted?.procedureId).toBe(procedureId);
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
            expect(persisted?.complainantName).toBeNull();
            expect(persisted?.complaintRegNumber).toBeNull();
            expect(persisted?.complaintSubject).toEqual([]);
            expect(persisted?.complaintDocumentId).toBeNull();
        });

        it("registers a complaint against a suspended procedure", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "CreateComplaint Suspended",
            });
            await procedureTestingRepository.setSuspension(procedureId);

            // Act
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    result.value.procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
        });

        it("registers a second complaint while another one is still live", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedureComplaint({
                namePrefix: "CreateComplaint Second",
            });

            // Act
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(persisted).toHaveLength(2);
        });
    });

    describe("failure", () => {
        it("rejects a complaint against a draft procedure", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "CreateComplaint Draft",
                procedureStatus: ProcedureStatus.Draft,
            });

            // Act
            const result = await createProcedureComplaintAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted =
                await procedureComplaintTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(persisted).toEqual([]);
        });

        it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
            "rejects a complaint against a %s procedure",
            async (procedureStatus) => {
                // Arrange
                const { procedureId } = await createPublishedProcedure({
                    namePrefix: "CreateComplaint Closed",
                    procedureStatus,
                });

                // Act
                const result = await createProcedureComplaintAction({
                    procedureId,
                });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it("returns a not-found result for an unknown procedure", async () => {
            // Arrange
            await createPublishedProcedure({
                namePrefix: "CreateComplaint Unknown",
            });
            const unknownProcedureId = createUuid();

            // Act
            const result = await createProcedureComplaintAction({
                procedureId: unknownProcedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids an officer of another organization and registers nothing", async () => {
            // Arrange
            const { procedureId } = await createPublishedProcedure({
                namePrefix: "CreateComplaint CrossOrg",
            });
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                createProcedureComplaintAction({ procedureId }),
            ).rejects.toThrow();
            const persisted =
                await procedureComplaintTestingRepository.findByProcedureId(
                    procedureId,
                );
            expect(persisted).toEqual([]);
        });
    });
});
