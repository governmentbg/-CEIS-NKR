import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findByProcedureId: vi.fn() },
}));
vi.mock(
    "../../infrastructure/termination-decision-document-read-only-repository",
    () => ({
        terminationDecisionDocumentReadOnlyRepository: {
            findAllByTerminationDecisionId: vi.fn(),
        },
    }),
);
vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: vi.fn(),
}));

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { expectFailureResult } from "@/tests/default-assertions";
import { getProcedure } from "../../../procedure";
import { getTerminationDecisionView } from "../../application/get-termination-decision-view/get-termination-decision-view";
import { terminationDecisionDocumentReadOnlyRepository } from "../../infrastructure/termination-decision-document-read-only-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const getProcedureMock = vi.mocked(getProcedure);
const findDecisionMock = vi.mocked(
    terminationDecisionRepository.findByProcedureId,
);
const findDocumentsMock = vi.mocked(
    terminationDecisionDocumentReadOnlyRepository.findAllByTerminationDecisionId,
);
const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const terminationDecisionId = "019ee082-2000-7000-a92b-02af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({ id: procedureId } as never);
    findDecisionMock.mockResolvedValue({ id: terminationDecisionId } as never);
    findDocumentsMock.mockResolvedValue([]);
    getConcedentMock.mockResolvedValue(null as never);
});

describe("getTerminationDecisionView", () => {
    describe("failure", () => {
        it("responds not found when the procedure has no termination decision", async () => {
            // Arrange
            findDecisionMock.mockResolvedValue(null as never);

            // Act
            const result = await getTerminationDecisionView(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
        });

        it("responds not found when the concedent of the procedure does not exist", async () => {
            // Act
            const result = await getTerminationDecisionView(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });
    });
});
