import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    findDecisionByIdMock,
    getProcedureMock,
    canManageAmendmentDecisionMock,
    findAllDocumentsMock,
    getConcedentMock,
    getProcedureOfficialIdMock,
    hasPublicationMock,
} = vi.hoisted(() => ({
    findDecisionByIdMock: vi.fn(),
    getProcedureMock: vi.fn(),
    canManageAmendmentDecisionMock: vi.fn(),
    findAllDocumentsMock: vi.fn(),
    getConcedentMock: vi.fn(),
    getProcedureOfficialIdMock: vi.fn(),
    hasPublicationMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: getConcedentMock,
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageAmendmentDecision: canManageAmendmentDecisionMock,
    },
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot",
    () => ({
        hasAmendmentDecisionPublication: hasPublicationMock,
        amendmentDecisionPublicationProcedureId: (procedure: { id: string }) =>
            procedure.id,
    }),
);

vi.mock(
    "../../application/get-procedure-official-id/get-procedure-official-id",
    () => ({
        getProcedureOfficialId: getProcedureOfficialIdMock,
    }),
);

vi.mock(
    "../../infrastructure/amendment-decision-document-read-only-repository",
    () => ({
        amendmentDecisionDocumentReadOnlyRepository: {
            findAllByAmendmentDecisionId: findAllDocumentsMock,
        },
    }),
);

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findById: findDecisionByIdMock,
    },
}));

import { getAmendmentDecisionView } from "../../application/get-amendment-decision-view/get-amendment-decision-view";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const decisionId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();

function buildDecision() {
    return {
        id: decisionId,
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
    };
}

function buildProcedure() {
    return {
        id: procedureId,
        amendmentOfProcedureId: null,
        concedentOrganizationId,
        concessionName: "Sunny Beach",
        status: "DRAFT",
        isJointProcedure: false,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionByIdMock.mockResolvedValue(buildDecision());
    getProcedureMock.mockResolvedValue(buildProcedure());
    canManageAmendmentDecisionMock.mockResolvedValue(undefined);
    findAllDocumentsMock.mockResolvedValue([]);
    getConcedentMock.mockResolvedValue({
        concedentName: "Varna Municipality",
        concedentType: ConcedentType.Municipal,
    });
    getProcedureOfficialIdMock.mockResolvedValue("00042-2026-0001");
    hasPublicationMock.mockResolvedValue(true);
});

describe("getAmendmentDecisionView", () => {
    describe("success", () => {
        it("returns the decision with the concedent's legal basis clause and its publication state", async () => {
            // Arrange
            const procedureOfficialId = "00042-2026-0001";
            getProcedureOfficialIdMock.mockResolvedValue(procedureOfficialId);

            // Act
            const result = await getAmendmentDecisionView(decisionId);

            // Assert
            expectSuccessResult(result);
            expect(canManageAmendmentDecisionMock).toHaveBeenCalledWith(
                expect.objectContaining({ id: decisionId }),
            );
            expect(result.value.decision.legalBasisArt17).toEqual(
                expect.any(String),
            );
            expect(result.value.decision.procedureOfficialId).toBe(
                procedureOfficialId,
            );
            expect(result.value.hasPublication).toBe(true);
            expect(result.value.publicationProcedureId).toBe(procedureId);
        });

        it("returns no legal basis clause when the concedent cannot be resolved", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await getAmendmentDecisionView(decisionId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.decision.legalBasisArt17).toBeNull();
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the decision does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);

            // Act
            const result = await getAmendmentDecisionView(decisionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageAmendmentDecisionMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the decision's procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await getAmendmentDecisionView(decisionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageAmendmentDecisionMock).not.toHaveBeenCalled();
        });
    });
});
