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
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import * as recordModule from "../../application/record-concession-state-gazette-issue/record-concession-state-gazette-issue";
import { recordConcessionStateGazetteIssueAction } from "../../application/record-concession-state-gazette-issue/record-concession-state-gazette-issue.action";

let canManageConcessionPublicationMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcessionPublication
>;
let recordMock: MockInstance<
    typeof recordModule.recordConcessionStateGazetteIssue
>;

const concessionPublicationId = createUuid();
const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    canManageConcessionPublicationMock = vi
        .spyOn(concessionAuthorizationService, "canManageConcessionPublication")
        .mockResolvedValue(
            success({
                concessionPublication: { id: concessionPublicationId },
                concession,
            }) as never,
        );
    recordMock = vi
        .spyOn(recordModule, "recordConcessionStateGazetteIssue")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("recordConcessionStateGazetteIssueAction", () => {
    describe("success", () => {
        it("records the issue on the authorized notice and revalidates the concession layout", async () => {
            // Arrange
            const recorded = success();
            recordMock.mockResolvedValue(recorded);

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionPublicationMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(recordMock).toHaveBeenCalledWith({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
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
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId: malformedId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageConcessionPublicationMock).not.toHaveBeenCalled();
            expect(recordMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without recording the issue", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionPublicationMock.mockResolvedValue(forbidden);

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expect(result).toBe(forbidden);
            expect(recordMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "not-pending",
            });
            recordMock.mockResolvedValue(rejected);

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
