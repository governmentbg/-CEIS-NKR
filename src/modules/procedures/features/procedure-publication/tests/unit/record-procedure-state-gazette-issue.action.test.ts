import { revalidatePath } from "next/cache";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import type { Procedure } from "../../../procedure";
import * as loadPublicationModule from "../../application/load-publication-for-action";
import * as recordModule from "../../application/record-procedure-state-gazette-issue/record-procedure-state-gazette-issue";
import { recordProcedureStateGazetteIssueAction } from "../../application/record-procedure-state-gazette-issue/record-procedure-state-gazette-issue.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

let canManageProcedurePublicationMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedurePublication
>;
let loadPublicationForActionMock: MockInstance<
    typeof loadPublicationModule.loadPublicationForAction
>;
let recordMock: MockInstance<
    typeof recordModule.recordProcedureStateGazetteIssue
>;

const procedurePublicationId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");
const procedure = {
    id: procedureId,
    concedentOrganizationId,
} as unknown as Procedure;

beforeEach(() => {
    canManageProcedurePublicationMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedurePublication")
        .mockResolvedValue(undefined);
    loadPublicationForActionMock = vi
        .spyOn(loadPublicationModule, "loadPublicationForAction")
        .mockResolvedValue({
            procedure,
            procedurePublicationId: createUuid(),
            publicationFormId: createUuid(),
            formKey: "bg:bgp001",
            kind: ProcedurePublicationKind.ConcessionNotice,
        });
    recordMock = vi
        .spyOn(recordModule, "recordProcedureStateGazetteIssue")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("recordProcedureStateGazetteIssueAction", () => {
    describe("success", () => {
        it("records the issue on the authorized notice and revalidates the procedure layout", async () => {
            // Arrange
            const recorded = success();
            recordMock.mockResolvedValue(recorded);

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageProcedurePublicationMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(recordMock).toHaveBeenCalledWith({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
            expect(result).toBe(recorded);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId: malformedId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageProcedurePublicationMock).not.toHaveBeenCalled();
            expect(recordMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(recordMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the procedure", async () => {
            // Arrange
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "not-pending",
            });
            recordMock.mockResolvedValue(rejected);

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
