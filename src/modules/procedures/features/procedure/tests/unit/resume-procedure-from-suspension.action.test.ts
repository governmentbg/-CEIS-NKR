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

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import { resumeProcedureFromSuspensionAction } from "../../application/resume-procedure-from-suspension/resume-procedure-from-suspension.action";
import * as resumeModule from "../../application/resume-procedure-from-suspension/resume-procedure-with-amendment";

const procedure = {
    id: "019ee082-1de6-7000-a92b-01af505a2bb6",
    concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2ba0",
};
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const proceduresPath = `/concedent/${procedure.concedentOrganizationId}/procedures`;

let canManageProcedureMock: MockInstance<
    typeof procedureAuthorizationService.canManageProcedure
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let resumeMock: MockInstance<
    typeof resumeModule.resumeProcedureWithAmendmentUseCase
>;

beforeEach(() => {
    canManageProcedureMock = vi
        .spyOn(procedureAuthorizationService, "canManageProcedure")
        .mockResolvedValue(undefined);
    getProcedureMock = vi
        .spyOn(getProcedureModule, "getProcedure")
        .mockResolvedValue(procedure as never);
    resumeMock = vi
        .spyOn(resumeModule, "resumeProcedureWithAmendmentUseCase")
        .mockResolvedValue(
            success({
                outcome: resumeModule.resumeProcedureAmendmentOutcome.created,
                amendmentId,
            }),
        );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("resumeProcedureFromSuspensionAction", () => {
    describe("success", () => {
        it("resumes the authorized procedure, returns the amendment outcome and revalidates", async () => {
            // Arrange & Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId: procedure.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeModule.resumeProcedureAmendmentOutcome.created,
                amendmentId,
            });
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(resumeMock).toHaveBeenCalledWith(procedure);
            expect(vi.mocked(revalidatePath).mock.calls).toEqual([
                [`${proceduresPath}/${procedure.id}`, "layout"],
                [`${proceduresPath}/${procedure.id}/management`],
                [proceduresPath],
            ]);
        });
    });

    describe("failure", () => {
        it("rejects an invalid procedure id without loading the procedure", async () => {
            // Arrange
            const invalidInput = { procedureId: "not-a-uuid" };

            // Act
            const result =
                await resumeProcedureFromSuspensionAction(invalidInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns not found without authorizing when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId: procedure.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(resumeMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.procedureResumeRequiresSuspension,
            });
            resumeMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId: procedure.id,
            });

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
