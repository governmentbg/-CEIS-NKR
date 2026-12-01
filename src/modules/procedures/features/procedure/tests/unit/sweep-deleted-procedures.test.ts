import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import * as openingDecision from "../../../opening-decision/application/delete-procedure-opening-decision/delete-procedure-opening-decision";
import * as procedureDocuments from "../../../procedure-documents/application/delete-procedure-documents/delete-procedure-documents";
import * as discardProcedurePublications from "../../../procedure-publication/application/discard-procedure-publications/discard-procedure-publications";
import {
    hardDeleteEligibleProcedure,
    sweepDeletedProcedures,
} from "../../application/sweep-deleted-procedures/sweep-deleted-procedures";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let loggerErrorMock: MockInstance<typeof logger.error>;
let findDeletedBeforeMock: MockInstance<
    typeof procedureRepository.findDeletedBefore
>;
let findByIdForUpdateMock: MockInstance<
    typeof procedureRepository.findByIdForUpdate
>;
let hardDeleteMock: MockInstance<
    typeof procedureRepository.hardDeleteIfDeleted
>;
let loadPublicationsMock: MockInstance<
    typeof discardProcedurePublications.loadDiscardableProcedurePublications
>;
let deletePublicationsMock: MockInstance<
    typeof discardProcedurePublications.deleteProcedurePublications
>;
let deleteOpeningDecisionMock: MockInstance<
    typeof openingDecision.deleteProcedureOpeningDecision
>;
let deleteDocumentsMock: MockInstance<
    typeof procedureDocuments.deleteProcedureDocuments
>;

const deletedProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const staleProcedureId = "019ee082-2000-7000-a92b-02af505a2bb6";
const brokenProcedureId = "019ee082-3000-7000-a92b-03af505a2bb6";
const publications = [{ id: "019ee082-4000-7000-a92b-04af505a2bb6" }];

beforeEach(() => {
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    loggerErrorMock = vi.spyOn(logger, "error").mockReturnValue(undefined);
    findDeletedBeforeMock = vi.spyOn(procedureRepository, "findDeletedBefore");
    findByIdForUpdateMock = vi
        .spyOn(procedureRepository, "findByIdForUpdate")
        .mockResolvedValue({
            id: deletedProcedureId,
            status: ProcedureStatus.Deleted,
        } as never);
    hardDeleteMock = vi
        .spyOn(procedureRepository, "hardDeleteIfDeleted")
        .mockResolvedValue(true);
    loadPublicationsMock = vi
        .spyOn(
            discardProcedurePublications,
            "loadDiscardableProcedurePublications",
        )
        .mockResolvedValue(success({ publications }) as never);
    deletePublicationsMock = vi
        .spyOn(discardProcedurePublications, "deleteProcedurePublications")
        .mockResolvedValue(undefined as never);
    deleteOpeningDecisionMock = vi
        .spyOn(openingDecision, "deleteProcedureOpeningDecision")
        .mockResolvedValue(undefined as never);
    deleteDocumentsMock = vi
        .spyOn(procedureDocuments, "deleteProcedureDocuments")
        .mockResolvedValue(undefined as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("sweepDeletedProcedures", () => {
    describe("success", () => {
        it("hard-deletes every expired deleted procedure and counts them", async () => {
            // Arrange
            findDeletedBeforeMock.mockResolvedValue([
                { id: deletedProcedureId },
            ] as never);

            // Act
            const summary = await sweepDeletedProcedures();

            // Assert
            expect(summary).toEqual({ hardDeletedCount: 1 });
            expect(deletePublicationsMock).toHaveBeenCalledWith(publications);
            expect(deleteOpeningDecisionMock).toHaveBeenCalledWith(
                deletedProcedureId,
            );
            expect(deleteDocumentsMock).toHaveBeenCalledWith(
                deletedProcedureId,
            );
        });

        it("counts only the procedures that were actually removed and keeps sweeping after a failure", async () => {
            // Arrange
            findDeletedBeforeMock.mockResolvedValue([
                { id: staleProcedureId },
                { id: brokenProcedureId },
                { id: deletedProcedureId },
            ] as never);
            findByIdForUpdateMock
                .mockResolvedValueOnce({
                    id: staleProcedureId,
                    status: ProcedureStatus.Draft,
                } as never)
                .mockRejectedValueOnce(new Error("connection reset"))
                .mockResolvedValueOnce({
                    id: deletedProcedureId,
                    status: ProcedureStatus.Deleted,
                } as never);

            // Act
            const summary = await sweepDeletedProcedures();

            // Assert
            expect(summary).toEqual({ hardDeletedCount: 1 });
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                "procedures.hard-delete.failed",
                { procedureId: brokenProcedureId },
            );
        });

        it("reports a procedure whose publications cannot be discarded and does not delete it", async () => {
            // Arrange
            const blocked = failure({
                kind: failureKind.state,
                messageKeyword: "publicationInFlight",
            });
            loadPublicationsMock.mockResolvedValue(blocked as never);

            // Act
            const deleted =
                await hardDeleteEligibleProcedure(deletedProcedureId);

            // Assert
            expect(deleted).toBe(false);
            expect(loggerErrorMock).toHaveBeenCalledWith(
                blocked.error,
                "procedures.hard-delete.publication-cleanup-blocked",
                { procedureId: deletedProcedureId },
            );
            expect(hardDeleteMock).not.toHaveBeenCalled();
        });

        it("leaves a procedure alone when it is no longer deleted by the time it is locked", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue({
                id: staleProcedureId,
                status: ProcedureStatus.Draft,
            } as never);

            // Act
            const deleted = await hardDeleteEligibleProcedure(staleProcedureId);

            // Assert
            expect(deleted).toBe(false);
            expect(deletePublicationsMock).not.toHaveBeenCalled();
            expect(hardDeleteMock).not.toHaveBeenCalled();
        });

        it("does not count a procedure the repository declines to remove", async () => {
            // Arrange
            findDeletedBeforeMock.mockResolvedValue([
                { id: deletedProcedureId },
            ] as never);
            hardDeleteMock.mockResolvedValue(false);

            // Act
            const summary = await sweepDeletedProcedures();

            // Assert
            expect(summary).toEqual({ hardDeletedCount: 0 });
        });
    });
});
