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
import * as publishModule from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue";
import { publishProcedureWithoutStateGazetteIssueAction } from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

let canManageProcedurePublicationMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedurePublication
>;
let loadPublicationForActionMock: MockInstance<
    typeof loadPublicationModule.loadPublicationForAction
>;
let publishMock: MockInstance<
    typeof publishModule.publishProcedureWithoutStateGazetteIssue
>;

const procedurePublicationId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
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
    publishMock = vi
        .spyOn(publishModule, "publishProcedureWithoutStateGazetteIssue")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishProcedureWithoutStateGazetteIssueAction", () => {
    describe("success", () => {
        it("publishes the authorized notice and revalidates the procedure layout", async () => {
            // Arrange
            const published = success();
            publishMock.mockResolvedValue(published);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                {
                    procedurePublicationId,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(canManageProcedurePublicationMock).toHaveBeenCalledWith(
                procedurePublicationId,
            );
            expect(publishMock).toHaveBeenCalledWith({
                procedurePublicationId,
                procedure,
            });
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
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
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                {
                    procedurePublicationId: malformedId,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageProcedurePublicationMock).not.toHaveBeenCalled();
            expect(publishMock).not.toHaveBeenCalled();
        });

        it("reports a publication that does not exist", async () => {
            // Arrange
            loadPublicationForActionMock.mockResolvedValue(null);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                {
                    procedurePublicationId,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(publishMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the procedure", async () => {
            // Arrange
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "not-awaiting",
            });
            publishMock.mockResolvedValue(rejected);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                {
                    procedurePublicationId,
                },
            );

            // Assert
            expect(result).toBe(rejected);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
