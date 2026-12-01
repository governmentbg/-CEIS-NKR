import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as applicationLog from "@/building-blocks/application-log";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { failure, failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import * as core from "@/modules/core/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { OpeningDecision } from "../../../opening-decision/domain/opening-decision";
import { openingDecisionRepository } from "../../../opening-decision/infrastructure/opening-decision-repository";
import { createProcedureUseCase } from "../../application/create-procedure/create-procedure";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let areConcedentContactDetailsValidMock: MockInstance<
    typeof core.areConcedentContactDetailsValid
>;
let getActiveConcedentOrganizationsForJointSelectionMock: MockInstance<
    typeof core.getActiveConcedentOrganizationsForJointSelection
>;
let getConcedentOrganizationNameAndTypeMock: MockInstance<
    typeof core.getConcedentOrganizationNameAndType
>;

const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const offeredJointConcedentOrganizationId =
    "019ee082-8000-7000-a92b-08af505a2bb6";
const unofferedJointConcedentOrganizationId =
    "019ee082-9000-7000-a92b-09af505a2bb6";
const input = {
    concessionName: "Плажна концесия Слънчев бряг",
    isAboveEuropeanThreshold: false,
    jointConcedentOrganizationIds: [],
    concedentOrganizationId,
};

beforeEach(() => {
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    areConcedentContactDetailsValidMock = vi
        .spyOn(core, "areConcedentContactDetailsValid")
        .mockResolvedValue(true);
    getActiveConcedentOrganizationsForJointSelectionMock = vi
        .spyOn(core, "getActiveConcedentOrganizationsForJointSelection")
        .mockResolvedValue([]);
    getConcedentOrganizationNameAndTypeMock = vi
        .spyOn(core, "getConcedentOrganizationNameAndType")
        .mockResolvedValue({
            organizationName: "Община Несебър",
            concedentName: "Кмет на община Несебър",
            concedentType: ConcedentType.Municipal,
        });
    vi.spyOn(procedureRepository, "create").mockResolvedValue(
        undefined as never,
    );
    vi.spyOn(openingDecisionRepository, "create").mockResolvedValue(
        undefined as never,
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createProcedureUseCase", () => {
    describe("success", () => {
        it("creates the draft procedure with its opening decision and logs the creation", async () => {
            // Arrange
            const createdInput = input as never;

            // Act
            const result = await createProcedureUseCase(createdInput);

            // Assert
            expectSuccessResult(result);
            expect(procedureRepository.create).toHaveBeenCalledTimes(1);
            expect(openingDecisionRepository.create).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId: result.value.procedureId,
            });
        });

        it("seeds the concedent and joint concedent names from their profiles", async () => {
            // Arrange
            getActiveConcedentOrganizationsForJointSelectionMock.mockResolvedValue(
                [
                    {
                        organizationId: offeredJointConcedentOrganizationId,
                        organizationName: "Министерство на туризма",
                        concedentName: "Министър на туризма",
                        concedentType: ConcedentType.State,
                    },
                ],
            );

            // Act
            const result = await createProcedureUseCase({
                ...input,
                jointConcedentOrganizationIds: [
                    offeredJointConcedentOrganizationId,
                ],
            });

            // Assert
            expectSuccessResult(result);
            const [created] = vi.mocked(procedureRepository.create).mock
                .calls[0] as [Procedure];
            expect(created.concedentName).toBe("Кмет на община Несебър");
            expect(created.jointConcedents).toEqual([
                {
                    organizationId: offeredJointConcedentOrganizationId,
                    concedentName: "Министър на туризма",
                },
            ]);
        });
    });

    describe("failure", () => {
        it("refuses to create a procedure while the concedent's contact details are incomplete", async () => {
            // Arrange
            areConcedentContactDetailsValidMock.mockResolvedValue(false);

            // Act
            const result = await createProcedureUseCase(input as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });

        it("refuses to create a procedure for an organization without a concedent profile", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureUseCase(input as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });

        it("refuses joint concedents when one of them is not offered for selection", async () => {
            // Arrange
            getActiveConcedentOrganizationsForJointSelectionMock.mockResolvedValue(
                [
                    { organizationId: offeredJointConcedentOrganizationId },
                ] as never,
            );

            // Act
            const result = await createProcedureUseCase({
                ...input,
                jointConcedentOrganizationIds: [
                    offeredJointConcedentOrganizationId,
                    unofferedJointConcedentOrganizationId,
                ],
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentOrganizationIds"]],
            });
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });

        it("returns the procedure creation failure without persisting anything", async () => {
            // Arrange
            const blankNameInput = { ...input, concessionName: "   " };

            // Act
            const result = await createProcedureUseCase(
                blankNameInput as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });

        it("returns the opening decision failure without creating the procedure", async () => {
            // Arrange
            const invalidDecision = failure({
                kind: failureKind.validation,
                messageKeyword: "procedureIdInvalid",
            });
            vi.spyOn(OpeningDecision, "create").mockReturnValue(
                invalidDecision as never,
            );

            // Act
            const result = await createProcedureUseCase(input as never);

            // Assert
            expect(result).toBe(invalidDecision);
            expect(procedureRepository.create).not.toHaveBeenCalled();
        });
    });
});
