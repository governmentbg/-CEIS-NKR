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
import * as publishModule from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue";
import { publishConcessionWithoutStateGazetteIssueAction } from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue.action";

let canManageConcessionPublicationMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcessionPublication
>;
let publishMock: MockInstance<
    typeof publishModule.publishConcessionWithoutStateGazetteIssue
>;

const concessionPublicationId = createUuid();
const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const concessionPublication = { id: concessionPublicationId };
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    canManageConcessionPublicationMock = vi
        .spyOn(concessionAuthorizationService, "canManageConcessionPublication")
        .mockResolvedValue(
            success({ concessionPublication, concession }) as never,
        );
    publishMock = vi
        .spyOn(publishModule, "publishConcessionWithoutStateGazetteIssue")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishConcessionWithoutStateGazetteIssueAction", () => {
    describe("success", () => {
        it("publishes the authorized notice and revalidates the concession layout", async () => {
            // Arrange
            const published = success();
            publishMock.mockResolvedValue(published);

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionPublicationMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(publishMock).toHaveBeenCalledWith({
                concessionPublication,
                concession,
            });
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(published);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId: malformedId,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageConcessionPublicationMock).not.toHaveBeenCalled();
            expect(publishMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without publishing", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionPublicationMock.mockResolvedValue(forbidden);

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            // Assert
            expect(result).toBe(forbidden);
            expect(publishMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "not-awaiting",
            });
            publishMock.mockResolvedValue(rejected);

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            // Assert
            expect(result).toBe(rejected);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
