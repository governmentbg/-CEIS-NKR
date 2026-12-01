import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    OpeningDecision,
    type OpeningDecisionProps,
} from "../../domain/opening-decision";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentStatus } from "../../domain/opening-decision-document-status";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";

const {
    getProcedureMock,
    findByProcedureIdMock,
    findAllDocumentsMock,
    getConcedentMock,
    hasPublicationMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    findByProcedureIdMock: vi.fn(),
    findAllDocumentsMock: vi.fn(),
    getConcedentMock: vi.fn(),
    hasPublicationMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: getConcedentMock,
}));
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock(
    "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot",
    () => ({ hasOpeningDecisionPublication: hasPublicationMock }),
);
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { findByProcedureId: findByProcedureIdMock },
}));
vi.mock(
    "../../infrastructure/opening-decision-document-read-only-repository",
    () => ({
        openingDecisionDocumentReadOnlyRepository: {
            findAllByOpeningDecisionId: findAllDocumentsMock,
        },
    }),
);

const { getOpeningDecisionView } = await import(
    "../../application/get-opening-decision-view/get-opening-decision-view"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const openingDecisionId = createUuid();

function buildProps(): OpeningDecisionProps {
    return {
        id: openingDecisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: false,
        status: OpeningDecisionStatus.Draft,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: null,
        hasEntryConditions: false,
        entryConditions: [],
        additionalOperativeClauses: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedOpeningDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
        concessionName: "Coastal parking",
        status: "draft",
        isAboveEuropeanThreshold: false,
    });
    findByProcedureIdMock.mockResolvedValue(new OpeningDecision(buildProps()));
    findAllDocumentsMock.mockResolvedValue([]);
    getConcedentMock.mockResolvedValue({
        concedentType: ConcedentType.Municipal,
        organizationName: "Municipality of Burgas",
        concedentName: "Municipality of Burgas",
    });
    hasPublicationMock.mockResolvedValue(false);
});

describe("getOpeningDecisionView", () => {
    describe("failure", () => {
        it("reports a concedent organization that no longer exists", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await getOpeningDecisionView(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
        });
    });

    describe("success", () => {
        it("lists each generated document with its type, status and timestamps", async () => {
            // Arrange
            const createdAt = new Date("2026-10-01T08:00:00.000Z");
            const updatedAt = new Date("2026-10-02T08:00:00.000Z");
            const documentId = createUuid();
            findAllDocumentsMock.mockResolvedValue([
                {
                    id: documentId,
                    type: OpeningDecisionDocumentType.PreliminaryControl,
                    status: OpeningDecisionDocumentStatus.Active,
                    createdAt,
                    updatedAt,
                    documentId: createUuid(),
                },
            ]);
            hasPublicationMock.mockResolvedValue(true);

            // Act
            const result = await getOpeningDecisionView(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.documents).toEqual([
                {
                    id: documentId,
                    type: OpeningDecisionDocumentType.PreliminaryControl,
                    status: OpeningDecisionDocumentStatus.Active,
                    createdAt,
                    updatedAt,
                },
            ]);
            expect(result.value.concedentType).toBe(ConcedentType.Municipal);
            expect(result.value.hasPublication).toBe(true);
            expect(result.value.decision.id).toBe(openingDecisionId);
        });
    });
});
