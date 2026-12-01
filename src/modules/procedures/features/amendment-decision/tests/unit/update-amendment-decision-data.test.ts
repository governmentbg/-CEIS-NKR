import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { getProcedureMock, updateDecisionMock } = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    updateDecisionMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        update: updateDecisionMock,
    },
}));

import { updateAmendmentDecisionDataUseCase } from "../../application/update-amendment-decision-data/update-amendment-decision-data";
import { AmendmentDecision } from "../../domain/amendment-decision";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const concedentOrganizationId = createUuid();
const procedureId = createUuid();

function buildProcedure(draftStatusResult = success()) {
    return {
        id: procedureId,
        concedentOrganizationId,
        ensureInDraftStatus: vi.fn(() => draftStatusResult),
    };
}

function buildDecision(): AmendmentDecision {
    return new AmendmentDecision({
        id: createUuid(),
        procedureId,
        status: AmendmentDecisionStatus.Draft,
        legalBasisCorrection: [],
        additionalLegalBasis: null,
        factualCircumstances: null,
        hasDocumentationChanges: null,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: null,
        signedAmendmentDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
    });
}

const input = {
    amendmentDecisionId: createUuid(),
    legalBasisCorrection: [AmendmentDecisionLegalBasis.Art79_4_5],
    additionalLegalBasis: "Basis",
    factualCircumstances: "Circumstances",
    hasDocumentationChanges: false,
    documentationChanges: [],
    additionalDispositiveItems: [],
    signatoryName: "Ivan Petrov",
};

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(buildProcedure());
});

describe("updateAmendmentDecisionDataUseCase", () => {
    describe("success", () => {
        it("updates the data of a decision whose procedure is in draft and returns the procedure it belongs to", async () => {
            // Arrange
            const decision = buildDecision();

            // Act
            const result = await updateAmendmentDecisionDataUseCase(
                decision,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(decision.signatoryName).toBe(input.signatoryName);
            expect(decision.factualCircumstances).toBe(
                input.factualCircumstances,
            );
            expect(decision.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
            expect(updateDecisionMock).toHaveBeenCalledWith(decision);
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);
            const decision = buildDecision();

            // Act
            const result = await updateAmendmentDecisionDataUseCase(
                decision,
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(decision.signatoryName).toBeNull();
            expect(updateDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the draft-status failure without updating when the procedure is no longer in draft", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            getProcedureMock.mockResolvedValue(buildProcedure(rejection));
            const decision = buildDecision();

            // Act
            const result = await updateAmendmentDecisionDataUseCase(
                decision,
                input,
            );

            // Assert
            expect(result).toBe(rejection);
            expect(decision.signatoryName).toBeNull();
            expect(updateDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the data failure without persisting when the decision data is invalid", async () => {
            // Arrange
            const decision = buildDecision();
            const blankSignatoryName = "";

            // Act
            const result = await updateAmendmentDecisionDataUseCase(decision, {
                ...input,
                signatoryName: blankSignatoryName,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(updateDecisionMock).not.toHaveBeenCalled();
        });
    });
});
