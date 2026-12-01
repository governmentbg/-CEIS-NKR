import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    ConcessionaireSelectionDecision,
    type ConcessionaireSelectionDecisionProps,
} from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

const DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const PROCEDURE_ID = "019ee082-1de6-7000-a92b-01af505a2bb6";
const USER_ID = "019ee082-4000-7000-a92b-04af505a2bb6";
const UPDATED_AT = new Date("2026-07-01T09:00:00.000Z");

const getDatabaseClientMock = vi.mocked(getDatabaseClient);
const findUniqueMock = vi.fn();
const updateMock = vi.fn();

function buildProps(
    overrides: Partial<ConcessionaireSelectionDecisionProps> = {},
): ConcessionaireSelectionDecisionProps {
    return {
        id: DECISION_ID,
        procedureId: PROCEDURE_ID,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
        additionalLegalBasis: null,
        commissionProtocolNumber: null,
        commissionProtocolDate: null,
        commissionAppointmentAct: null,
        otherFactualCircumstances: null,
        awardedParticipant: null,
        technicalFunctionalRequirements: [],
        concessionValue: null,
        otherFinancialEconomicRequirements: [],
        legalRequirements: [],
        secondRankAwardReason: null,
        improvementConditionRequired: null,
        improvementConditions: null,
        contractSigningSubject: null,
        contractSigningTermDays: null,
        additionalDispositiveItems: [],
        motives: null,
        signatoryName: null,
        signedDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

function buildRow(
    overrides: Partial<
        Prisma.ConcessionaireSelectionDecisionGetPayload<NonNullable<unknown>>
    > = {},
): Prisma.ConcessionaireSelectionDecisionGetPayload<NonNullable<unknown>> {
    return {
        id: DECISION_ID,
        procedureId: PROCEDURE_ID,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        status: ConcessionaireSelectionDecisionStatus.ReadyForDownload,
        additionalLegalBasis: null,
        commissionProtocolNumber: null,
        commissionProtocolDate: null,
        commissionAppointmentAct: null,
        otherFactualCircumstances: null,
        awardedParticipantName: null,
        awardedParticipantRegistrationData: null,
        awardedParticipantNationality: null,
        awardedParticipantIsGroup: null,
        awardedParticipantGroupMembers: null,
        awardedParticipantGroupRepresentative: null,
        technicalFunctionalRequirements: [],
        concessionValue: null,
        otherFinancialEconomicRequirements: [],
        legalRequirements: [],
        secondRankAwardReason: null,
        improvementConditionRequired: null,
        improvementConditions: null,
        contractSigningSubject: null,
        contractSigningTermDays: null,
        additionalDispositiveItems: [],
        motives: null,
        signatoryName: null,
        signedDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        createdAt: UPDATED_AT,
        createdByUserId: USER_ID,
        updatedAt: UPDATED_AT,
        updatedByUserId: USER_ID,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock.mockReturnValue({
        concessionaireSelectionDecision: {
            findUnique: findUniqueMock,
            update: updateMock,
        },
    } as unknown as ReturnType<typeof getDatabaseClient>);
});

describe("concessionaireSelectionDecisionRepository.findById", () => {
    describe("success", () => {
        it("maps an awarded participant row without stored group members to an empty member list", async () => {
            // Arrange
            const row = buildRow({
                awardedParticipantName: "Концесия Груп ЕООД",
                awardedParticipantRegistrationData: "203456789",
                awardedParticipantNationality: "BGR",
                awardedParticipantIsGroup: false,
                awardedParticipantGroupMembers: null,
                awardedParticipantGroupRepresentative: null,
            });
            findUniqueMock.mockResolvedValue(row);

            // Act
            const decision =
                await concessionaireSelectionDecisionRepository.findById(
                    DECISION_ID,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { id: DECISION_ID },
            });
            expect(decision?.awardedParticipant).toEqual({
                name: row.awardedParticipantName,
                registrationData: row.awardedParticipantRegistrationData,
                nationality: row.awardedParticipantNationality,
                isGroup: row.awardedParticipantIsGroup,
                groupMembers: [],
                groupRepresentative: null,
            });
        });
    });
});

describe("concessionaireSelectionDecisionRepository.updateIfUnchanged", () => {
    describe("failure", () => {
        it("rejects a decision that was not loaded from the database", async () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const updatePromise =
                concessionaireSelectionDecisionRepository.updateIfUnchanged(
                    decision,
                );

            // Assert
            await expect(updatePromise).rejects.toThrow(
                "An optimistic concessionaire selection decision update requires an entity loaded from the database.",
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("rethrows a database error other than a missing record", async () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({ updatedAt: UPDATED_AT }),
            );
            const databaseError = new Prisma.PrismaClientKnownRequestError(
                "Unique constraint failed on the fields: (`signedDocumentId`)",
                { code: "P2002", clientVersion: "test" },
            );
            updateMock.mockRejectedValue(databaseError);

            // Act
            const updatePromise =
                concessionaireSelectionDecisionRepository.updateIfUnchanged(
                    decision,
                );

            // Assert
            await expect(updatePromise).rejects.toBe(databaseError);
            expect(updateMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: DECISION_ID, updatedAt: UPDATED_AT },
                }),
            );
        });
    });
});
