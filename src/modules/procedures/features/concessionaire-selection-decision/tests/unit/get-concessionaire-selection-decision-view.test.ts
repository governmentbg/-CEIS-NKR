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
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as openingDecision from "../../../opening-decision";
import * as procedure from "../../../procedure";
import { getLegalBasisConcedentClause } from "../../documents/concessionaire-selection-decision-document-content";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const {
    findDecisionByIdMock,
    findAllByProcedureIdMock,
    getConcedentMock,
    findDocumentsMock,
} = vi.hoisted(() => ({
    findDecisionByIdMock: vi.fn(),
    findAllByProcedureIdMock: vi.fn(),
    getConcedentMock: vi.fn(),
    findDocumentsMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: getConcedentMock,
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-document-read-only-repository",
    () => ({
        concessionaireSelectionDecisionDocumentReadOnlyRepository: {
            findAllByDecisionId: findDocumentsMock,
        },
    }),
);

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findById: findDecisionByIdMock,
            findAllByProcedureId: findAllByProcedureIdMock,
        },
    }),
);

import { getConcessionaireSelectionDecisionView } from "../../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();

let getProcedureMock: MockInstance<typeof procedure.getProcedure>;

function buildDecision(kind: string) {
    return {
        id: createUuid(),
        procedureId,
        kind,
        status: "DRAFT",
        isSecondRanked:
            kind === ConcessionaireSelectionDecisionKind.SecondRanked,
        decisionNumber: null,
        decisionDate: null,
    };
}

function buildProcedure() {
    return {
        id: procedureId,
        concedentOrganizationId,
        concessionName: "Sunny Beach",
        concedentName: "Mayor of Varna",
        status: "EVALUATING_OFFERS",
        isJointProcedure: false,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findDocumentsMock.mockResolvedValue([]);
    getProcedureMock = vi
        .spyOn(procedure, "getProcedure")
        .mockResolvedValue(buildProcedure() as never);
    getConcedentMock.mockResolvedValue({
        concedentName: "Varna Municipality",
        concedentType: ConcedentType.Municipal,
    });
    vi.spyOn(openingDecision, "getProcedureOpeningAct").mockResolvedValue(null);
    findAllByProcedureIdMock.mockResolvedValue([]);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getConcessionaireSelectionDecisionView", () => {
    describe("success", () => {
        it("returns the first-ranked decision with its concedent and procedure details", async () => {
            // Arrange
            const decision = buildDecision(
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );
            findDecisionByIdMock.mockResolvedValue(decision);
            findAllByProcedureIdMock.mockResolvedValue([decision]);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                decision.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedure.id).toBe(procedureId);
            expect(result.value.decision.kind).toBe(
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );
            expect(result.value.decision.legalBasisArt17).toBe(
                getLegalBasisConcedentClause({
                    concedentType: ConcedentType.Municipal,
                    isJointProcedure: false,
                }),
            );
            expect(result.value.decision.grantorTitle).toBe("Mayor of Varna");
            expect(
                result.value.decision.previousAwardDecisionNumber,
            ).toBeNull();
            expect(result.value.secondRankDecisionId).toBeNull();
        });

        it("returns no legal basis clause but keeps the procedure's own grantor when the concedent cannot be resolved", async () => {
            // Arrange
            const decision = buildDecision(
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );
            findDecisionByIdMock.mockResolvedValue(decision);
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                decision.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.legalBasisArt17).toBeNull();
            expect(result.value.decision.grantorTitle).toBe("Mayor of Varna");
        });

        it("returns no previous award decision for a second-ranked decision whose first-ranked sibling is missing", async () => {
            // Arrange
            const secondRanked = buildDecision(
                ConcessionaireSelectionDecisionKind.SecondRanked,
            );
            findDecisionByIdMock.mockResolvedValue(secondRanked);
            findAllByProcedureIdMock.mockResolvedValue([secondRanked]);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                secondRanked.id,
            );

            // Assert
            expectSuccessResult(result);
            expect(
                result.value.decision.previousAwardDecisionNumber,
            ).toBeNull();
            expect(result.value.decision.previousAwardDecisionDate).toBeNull();
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the decision does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                createUuid(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });

        it("returns a not-found failure when the decision's procedure does not exist", async () => {
            // Arrange
            const decision = buildDecision(
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );
            findDecisionByIdMock.mockResolvedValue(decision);
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionaireSelectionDecisionView(
                decision.id,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
