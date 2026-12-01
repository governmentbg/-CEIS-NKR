import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type AwardedParticipant,
    ConcessionaireSelectionDecision,
    type ConcessionaireSelectionDecisionProps,
    type FirstRankedDecisionDataInput,
    type SecondRankedDecisionDataInput,
    type SignConcessionaireSelectionDecisionInput,
} from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { ContractSigningSubject } from "../../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";

const VALID_PROCEDURE_ID = "019ee082-1de6-7000-a92b-01af505a2bb6";
const DECISION_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const SIGNED_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");
const PROTOCOL_DATE = new Date("2026-06-20T09:00:00.000Z");
const TEXT_LIST_FIELDS = [
    "technicalFunctionalRequirements",
    "otherFinancialEconomicRequirements",
    "legalRequirements",
    "additionalDispositiveItems",
] as const;

function buildAwardedParticipant(
    overrides: Partial<AwardedParticipant> = {},
): AwardedParticipant {
    return {
        name: "Концесия Груп ЕООД",
        registrationData: "203456789",
        nationality: "BGR",
        isGroup: false,
        groupMembers: [],
        groupRepresentative: null,
        ...overrides,
    };
}

function buildProps(
    overrides: Partial<ConcessionaireSelectionDecisionProps> = {},
): ConcessionaireSelectionDecisionProps {
    return {
        id: DECISION_ID,
        procedureId: VALID_PROCEDURE_ID,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        status: ConcessionaireSelectionDecisionStatus.Draft,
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

function buildUpdateInput(
    overrides: Partial<FirstRankedDecisionDataInput> = {},
): FirstRankedDecisionDataInput {
    return {
        additionalLegalBasis: null,
        commissionProtocolNumber: "12",
        commissionProtocolDate: PROTOCOL_DATE,
        commissionAppointmentAct: "Заповед № 5 от 01.06.2026 г.",
        otherFactualCircumstances: null,
        awardedParticipant: buildAwardedParticipant(),
        technicalFunctionalRequirements: ["Изискване 1"],
        concessionValue: 1_250_000.5,
        otherFinancialEconomicRequirements: [],
        legalRequirements: ["Правно изискване 1"],
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        contractSigningTermDays: 30,
        additionalDispositiveItems: [],
        motives: "Мотиви за издаване на решението",
        signatoryName: "Иван Петров",
        ...overrides,
    };
}

function buildSecondRankedProps(
    overrides: Partial<ConcessionaireSelectionDecisionProps> = {},
): ConcessionaireSelectionDecisionProps {
    return buildProps({
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
        ...overrides,
    });
}

function buildSecondRankedUpdateInput(
    overrides: Partial<SecondRankedDecisionDataInput> = {},
): SecondRankedDecisionDataInput {
    return {
        additionalLegalBasis: null,
        otherFactualCircumstances: null,
        awardedParticipant: buildAwardedParticipant(),
        technicalFunctionalRequirements: ["Изискване 1"],
        concessionValue: 980_000.75,
        otherFinancialEconomicRequirements: [],
        legalRequirements: ["Правно изискване 1"],
        secondRankAwardReason: SecondRankAwardReason.RefusedContract,
        improvementConditionRequired: false,
        improvementConditions: null,
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        contractSigningTermDays: 30,
        additionalDispositiveItems: [],
        motives: "Мотиви за издаване на решението",
        signatoryName: "Иван Петров",
        ...overrides,
    };
}

function buildSignInput(
    overrides: Partial<SignConcessionaireSelectionDecisionInput> = {},
): SignConcessionaireSelectionDecisionInput {
    return {
        signedDocumentId: SIGNED_DOCUMENT_ID,
        decisionNumber: "CSD-42/2026",
        decisionDate: DECISION_DATE,
        ...overrides,
    };
}

describe("ConcessionaireSelectionDecision.create", () => {
    describe("success", () => {
        it("creates a draft decision with empty lists and null business fields", () => {
            // Arrange
            const input = {
                procedureId: VALID_PROCEDURE_ID,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            };

            // Act
            const result = ConcessionaireSelectionDecision.create(input);

            // Assert
            expectSuccessResult(result);
            const { concessionaireSelectionDecision } = result.value;
            expect(concessionaireSelectionDecision.procedureId).toBe(
                input.procedureId,
            );
            expect(concessionaireSelectionDecision.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
            expect(
                concessionaireSelectionDecision.technicalFunctionalRequirements,
            ).toEqual([]);
            expect(concessionaireSelectionDecision.legalRequirements).toEqual(
                [],
            );
            expect(
                concessionaireSelectionDecision.additionalDispositiveItems,
            ).toEqual([]);
            expect(
                concessionaireSelectionDecision.awardedParticipant,
            ).toBeNull();
            expect(concessionaireSelectionDecision.signedDocumentId).toBeNull();
            expect(concessionaireSelectionDecision.decisionNumber).toBeNull();
            expect(concessionaireSelectionDecision.decisionDate).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid", () => {
            // Arrange
            const procedureId = "not-a-uuid";

            // Act
            const result = ConcessionaireSelectionDecision.create({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });
    });
});

describe("ConcessionaireSelectionDecision.updateData", () => {
    describe("success", () => {
        it("stores the decision data and advances a draft decision to ready-for-download", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const input = buildUpdateInput();

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
            expect(decision.commissionProtocolNumber).toBe(
                input.commissionProtocolNumber,
            );
            expect(decision.commissionProtocolDate).toEqual(
                input.commissionProtocolDate,
            );
            expect(decision.concessionValue).toBe(input.concessionValue);
            expect(decision.contractSigningSubject).toBe(
                input.contractSigningSubject,
            );
            expect(decision.contractSigningTermDays).toBe(
                input.contractSigningTermDays,
            );
            expect(decision.motives).toBe(input.motives);
        });

        it("accepts a group participant with members and a representative", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const awardedParticipant = buildAwardedParticipant({
                isGroup: true,
                groupMembers: [
                    { name: "Партньор АД", registrationData: "111222333" },
                ],
                groupRepresentative: "Концесия Груп ЕООД",
            });

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant }),
            );

            // Assert
            expectSuccessResult(result);
            expect(decision.awardedParticipant?.groupMembers).toEqual(
                awardedParticipant.groupMembers,
            );
            expect(decision.awardedParticipant?.groupRepresentative).toBe(
                awardedParticipant.groupRepresentative,
            );
        });

        it("resets a ready-for-sign decision back to ready-for-download so the document is regenerated", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.updateData(buildUpdateInput());

            // Assert
            expectSuccessResult(result);
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
        });

        it.each(TEXT_LIST_FIELDS)(
            "accepts a %s row at the maximum length",
            (field) => {
                // Arrange
                const decision = new ConcessionaireSelectionDecision(
                    buildProps(),
                );
                const row = "а".repeat(StringType.Text8000);

                // Act
                const result = decision.updateData(
                    buildUpdateInput({ [field]: [row] }),
                );

                // Assert
                expectSuccessResult(result);
                expect(decision[field]).toEqual([row]);
            },
        );
    });

    describe("failure", () => {
        it("rejects an update on a signed decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.Signed,
                }),
            );

            // Act
            const result = decision.updateData(buildUpdateInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotEditable,
            );
        });

        it("rejects a missing awarded participant", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipant"]],
            });
        });

        it("rejects a group participant without members", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const awardedParticipant = buildAwardedParticipant({
                isGroup: true,
                groupMembers: [],
                groupRepresentative: "Концесия Груп ЕООД",
            });

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipant", "groupMembers"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.groupMembersRequired,
            );
        });

        it("rejects group data on a participant that is not a group", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const awardedParticipant = buildAwardedParticipant({
                isGroup: false,
                groupMembers: [
                    { name: "Партньор АД", registrationData: "111222333" },
                ],
            });

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipant", "groupMembers"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.groupDataMustBeEmpty,
            );
        });

        it("rejects an empty technical and functional requirements list", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ technicalFunctionalRequirements: [] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["technicalFunctionalRequirements"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors
                    .technicalFunctionalRequirementsRequired,
            );
        });

        it("rejects an empty legal requirements list", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ legalRequirements: [] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalRequirements"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.legalRequirementsRequired,
            );
        });

        it.each(TEXT_LIST_FIELDS)(
            "rejects a %s row longer than the maximum length",
            (field) => {
                // Arrange
                const decision = new ConcessionaireSelectionDecision(
                    buildProps(),
                );
                const row = "а".repeat(StringType.Text8000 + 1);

                // Act
                const result = decision.updateData(
                    buildUpdateInput({ [field]: [row] }),
                );

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [[field, 0]],
                });
                expect(result.error.issues?.[0]?.messageKeyword).toBe(
                    `${validation.keywords.maxLength}|max:${StringType.Text8000}`,
                );
            },
        );

        it("rejects a concession value with more than two decimal places", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ concessionValue: 1000.123 }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionValue"]],
            });
        });

        it("rejects a contract signing term of zero days", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ contractSigningTermDays: 0 }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractSigningTermDays"]],
            });
        });

        it("rejects a signatory name with a single word", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ signatoryName: "Иван" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
        });

        it("rejects a missing contract signing subject", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ contractSigningSubject: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractSigningSubject"]],
            });
        });

        it("rejects a contract signing subject outside the nomenclature", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const contractSigningSubject =
                "UNKNOWN_SUBJECT" as ContractSigningSubject;

            // Act
            const result = decision.updateData(
                buildUpdateInput({ contractSigningSubject }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["contractSigningSubject"],
                messageKeyword: validation.keywords.invalid,
            });
            expect(decision.contractSigningSubject).toBeNull();
        });

        it("rejects an additional legal basis longer than the maximum length", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const additionalLegalBasis = "а".repeat(StringType.Text500 + 1);

            // Act
            const result = decision.updateData(
                buildUpdateInput({ additionalLegalBasis }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["additionalLegalBasis"],
                messageKeyword: `${validation.keywords.maxLength}|max:${StringType.Text500}`,
            });
        });

        it("rejects other factual circumstances longer than the maximum length", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const otherFactualCircumstances = "а".repeat(
                StringType.Text4000 + 1,
            );

            // Act
            const result = decision.updateData(
                buildUpdateInput({ otherFactualCircumstances }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["otherFactualCircumstances"],
                messageKeyword: `${validation.keywords.maxLength}|max:${StringType.Text4000}`,
            });
        });

        it("rejects a missing commission protocol date", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ commissionProtocolDate: null }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["commissionProtocolDate"],
                messageKeyword: validation.keywords.required,
            });
        });

        it("rejects a commission protocol date that is not a valid date", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const commissionProtocolDate = new Date(Number.NaN);

            // Act
            const result = decision.updateData(
                buildUpdateInput({ commissionProtocolDate }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["commissionProtocolDate"],
                messageKeyword: validation.keywords.invalid,
            });
        });

        it("rejects a blank awarded participant nationality", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const awardedParticipant = buildAwardedParticipant({
                nationality: "   ",
            });

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["awardedParticipant", "nationality"],
                messageKeyword: validation.keywords.required,
            });
        });

        it("rejects an awarded participant nationality outside the country nomenclature", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const awardedParticipant = buildAwardedParticipant({
                nationality: "XXX",
            });

            // Act
            const result = decision.updateData(
                buildUpdateInput({ awardedParticipant }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["awardedParticipant", "nationality"],
                messageKeyword: validation.keywords.invalid,
            });
        });

        it("rejects a missing signatory name", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.updateData(
                buildUpdateInput({ signatoryName: null }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["signatoryName"],
                messageKeyword: validation.keywords.required,
            });
        });
    });
});

describe("ConcessionaireSelectionDecision.markReadyForSign", () => {
    describe("success", () => {
        it("advances a ready-for-download decision to ready-for-sign", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForDownload,
                }),
            );

            // Act
            decision.markReadyForSign();

            // Assert
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
        });

        it("leaves a draft decision untouched", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            decision.markReadyForSign();

            // Assert
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });
    });
});

describe("ConcessionaireSelectionDecision.ensureCanGenerateDocument", () => {
    describe("success", () => {
        it("allows generating from ready-for-download", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForDownload,
                }),
            );

            // Act
            const result = decision.ensureCanGenerateDocument();

            // Assert
            expectSuccessResult(result);
        });

        it("allows regenerating from ready-for-sign", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.ensureCanGenerateDocument();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects generating while the decision is still a draft", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());

            // Act
            const result = decision.ensureCanGenerateDocument();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotReadyForDownload,
            );
        });

        it("rejects generating once the decision is signed", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.Signed,
                }),
            );

            // Act
            const result = decision.ensureCanGenerateDocument();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionSigned,
            );
        });
    });
});

describe("ConcessionaireSelectionDecision.sign", () => {
    describe("success", () => {
        it("records the signed document, number and date and moves the decision to signed", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );
            const input = buildSignInput();

            // Act
            const result = decision.sign(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.Signed,
            );
            expect(decision.signedDocumentId).toBe(input.signedDocumentId);
            expect(decision.decisionNumber).toBe(input.decisionNumber);
            expect(decision.decisionDate).toEqual(input.decisionDate);
        });
    });

    describe("failure", () => {
        it("rejects signing a decision that is only ready for download", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForDownload,
                }),
            );

            // Act
            const result = decision.sign(buildSignInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionCannotBeSigned,
            );
        });

        it("rejects a decision date in the future", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.sign(
                buildSignInput({ decisionDate: new Date("2999-01-01") }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
            );
        });

        it("rejects a missing decision number", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.sign(
                buildSignInput({ decisionNumber: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"]],
            });
        });

        it("rejects a missing decision date", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.sign(
                buildSignInput({ decisionDate: null }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["decisionDate"],
                messageKeyword: validation.keywords.required,
            });
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a decision date that is not a valid date", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );
            const decisionDate = new Date(Number.NaN);

            // Act
            const result = decision.sign(buildSignInput({ decisionDate }));

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["decisionDate"],
                messageKeyword: validation.keywords.invalid,
            });
            expect(decision.signedDocumentId).toBeNull();
        });
    });
});

describe("ConcessionaireSelectionDecision.ensureSigned", () => {
    describe("success", () => {
        it("allows a signed decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.Signed,
                }),
            );

            // Act
            const result = decision.ensureSigned();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a decision that is only ready for sign", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.ReadyForSign,
                }),
            );

            // Act
            const result = decision.ensureSigned();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotSigned,
            );
        });
    });
});

describe("ConcessionaireSelectionDecision.updateData for a second-place decision", () => {
    describe("success", () => {
        it("stores the ground for the second-place award and advances to ready-for-download", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                secondRankAwardReason: SecondRankAwardReason.MissingEvidence,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.secondRankAwardReason).toBe(
                input.secondRankAwardReason,
            );
            expect(decision.improvementConditionRequired).toBe(false);
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            );
        });

        it("stores the improvement condition when one is set", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const improvementConditions =
                "Подобряване на предложението по критерий „Размер на концесионното възнаграждение“.";
            const input = buildSecondRankedUpdateInput({
                improvementConditionRequired: true,
                improvementConditions,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.improvementConditions).toBe(improvementConditions);
        });

        it("drops a condition text that no longer applies when the condition is turned off", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                improvementConditionRequired: false,
                improvementConditions: "Оттеглено условие",
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.improvementConditions).toBeNull();
        });

        it("stores the specification the second-place award concretizes", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput();

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.concessionValue).toBe(input.concessionValue);
            expect(decision.technicalFunctionalRequirements).toEqual(
                input.technicalFunctionalRequirements,
            );
            expect(decision.legalRequirements).toEqual(input.legalRequirements);
        });

        it("leaves the commission columns untouched", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput();

            // Act
            const result = decision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(decision.commissionProtocolNumber).toBeNull();
            expect(decision.commissionProtocolDate).toBeNull();
            expect(decision.commissionAppointmentAct).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a missing ground for the second-place award", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                secondRankAwardReason: null,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["secondRankAwardReason"]],
            });
        });

        it("rejects a ground for the second-place award outside the nomenclature", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                secondRankAwardReason:
                    "UNKNOWN_REASON" as SecondRankAwardReason,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toContainEqual({
                path: ["secondRankAwardReason"],
                messageKeyword: validation.keywords.invalid,
            });
            expect(decision.secondRankAwardReason).toBeNull();
        });

        it("rejects a missing improvement-condition answer", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                improvementConditionRequired: null,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["improvementConditionRequired"]],
            });
        });

        it("rejects an empty condition text when the condition is set", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                improvementConditionRequired: true,
                improvementConditions: null,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["improvementConditions"]],
            });
        });

        it("rejects a second-place decision without technical and functional requirements", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                technicalFunctionalRequirements: [],
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["technicalFunctionalRequirements"]],
            });
        });

        it("rejects a second-place decision without a concession value", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                concessionValue: null,
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionValue"]],
            });
        });

        it("rejects a second-place decision without legal requirements", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildSecondRankedUpdateInput({
                legalRequirements: [],
            });

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalRequirements"]],
            });
        });

        it("rejects a first-ranked input shape on a second-place decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps(),
            );
            const input = buildUpdateInput();

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });

        it("rejects a second-place input shape on a first-ranked decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(buildProps());
            const input = buildSecondRankedUpdateInput();

            // Act
            const result = decision.updateData(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(decision.status).toBe(
                ConcessionaireSelectionDecisionStatus.Draft,
            );
        });
    });
});

describe("ConcessionaireSelectionDecision.ensureDeletable", () => {
    describe("success", () => {
        it.each([
            ConcessionaireSelectionDecisionStatus.Draft,
            ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            ConcessionaireSelectionDecisionStatus.ReadyForSign,
        ])("allows discarding an award decision in %s", (status) => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({ status }),
            );

            // Act
            const result = decision.ensureDeletable();

            // Assert
            expectSuccessResult(result);
            expect(decision.isDeletable).toBe(true);
        });

        it.each([
            ConcessionaireSelectionDecisionStatus.Draft,
            ConcessionaireSelectionDecisionStatus.ReadyForDownload,
            ConcessionaireSelectionDecisionStatus.ReadyForSign,
        ])("allows discarding a second-place decision in %s", (status) => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps({ status }),
            );

            // Act
            const result = decision.ensureDeletable();

            // Assert
            expectSuccessResult(result);
            expect(decision.isDeletable).toBe(true);
        });
    });

    describe("failure", () => {
        it("refuses a signed award decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildProps({
                    status: ConcessionaireSelectionDecisionStatus.Signed,
                }),
            );

            // Act
            const result = decision.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            );
            expect(decision.isDeletable).toBe(false);
        });

        it("refuses a signed second-place decision", () => {
            // Arrange
            const decision = new ConcessionaireSelectionDecision(
                buildSecondRankedProps({
                    status: ConcessionaireSelectionDecisionStatus.Signed,
                }),
            );

            // Act
            const result = decision.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            );
            expect(decision.isDeletable).toBe(false);
        });
    });
});
