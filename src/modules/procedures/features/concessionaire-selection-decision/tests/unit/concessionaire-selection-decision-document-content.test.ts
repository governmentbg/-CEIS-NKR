import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";

import {
    concessionaireSelectionDecisionDocumentText,
    formatAwardIntro,
    formatCommissionProtocolParagraph,
    formatConcessionValueItem,
    formatContractSigningTerm,
    formatDecisionNumberAndDate,
    formatGroupMember,
    formatLegalBasisParagraph,
    formatParticipant,
    formatSecondRankGroundParagraph,
    getConcessionaireSelectionDecisionDocumentFileName,
    getContractSigningSubjectText,
    getLegalBasisConcedentClause,
    getSecondRankAwardReasonText,
} from "../../documents/concessionaire-selection-decision-document-content";
import { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ContractSigningSubject } from "../../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";

const PROTOCOL_DATE = new Date("2026-06-20T09:00:00.000Z");
const OPENING_DECISION_DATE = new Date("2026-03-05T09:00:00.000Z");
const PREVIOUS_AWARD_DECISION_DATE = new Date("2026-06-25T09:00:00.000Z");
const CONCESSION_NAME = "Морски плаж Слънчев бряг - централен";

const previousAwardDecision = {
    decisionNumber: "CSD-42/2026",
    decisionDate: PREVIOUS_AWARD_DECISION_DATE,
} as const;

const commissionParagraphInput = {
    commissionProtocolNumber: "12",
    commissionProtocolDate: PROTOCOL_DATE,
    concessionName: "Морски плаж Слънчев бряг - централен",
    commissionAppointmentAct: "Заповед № 5 от 01.06.2026 г.",
    commissionAppointmentGrantor: "Министър на туризма",
} as const;

describe("getLegalBasisConcedentClause", () => {
    describe("success", () => {
        it("maps a state concedent to чл. 17, ал. 4", () => {
            // Arrange & Act
            const clause = getLegalBasisConcedentClause({
                concedentType: ConcedentType.State,
                isJointProcedure: false,
            });

            // Assert
            expect(clause).toBe("чл. 17, ал. 4 от Закона за концесиите");
        });

        it("maps a municipal concedent to чл. 17, ал. 5", () => {
            // Arrange & Act
            const clause = getLegalBasisConcedentClause({
                concedentType: ConcedentType.Municipal,
                isJointProcedure: false,
            });

            // Assert
            expect(clause).toBe("чл. 17, ал. 5 от Закона за концесиите");
        });

        it.each([ConcedentType.State, ConcedentType.Municipal])(
            "maps a joint procedure conducted by a %s concedent to чл. 17, ал. 6",
            (concedentType) => {
                // Arrange & Act
                const clause = getLegalBasisConcedentClause({
                    concedentType,
                    isJointProcedure: true,
                });

                // Assert
                expect(clause).toBe("чл. 17, ал. 6 от Закона за концесиите");
            },
        );
    });
});

describe("formatLegalBasisParagraph", () => {
    describe("success", () => {
        it("renders only the concedent's чл. 17 option when no additional basis is entered", () => {
            // Arrange
            const additionalLegalBasis = null;

            // Act
            const paragraph = formatLegalBasisParagraph({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                concedentType: ConcedentType.State,
                isJointProcedure: false,
                additionalLegalBasis,
            });

            // Assert
            expect(paragraph).toBe(
                "На основание чл. 116, ал. 1 и 2 от Закона за концесиите, във връзка с чл. 17, ал. 4 от Закона за концесиите",
            );
            expect(paragraph).not.toContain("и във връзка с:");
            expect(paragraph).not.toContain("ал. 5");
        });

        it("cites чл. 17, ал. 6 for a joint procedure conducted by a state concedent", () => {
            // Arrange
            const additionalLegalBasis = null;

            // Act
            const paragraph = formatLegalBasisParagraph({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                concedentType: ConcedentType.State,
                isJointProcedure: true,
                additionalLegalBasis,
            });

            // Assert
            expect(paragraph).toContain(
                "чл. 17, ал. 6 от Закона за концесиите",
            );
            expect(paragraph).not.toContain("ал. 4");
        });

        it("appends the „и във връзка с:“ prefix and the value when an additional basis is entered", () => {
            // Arrange
            const additionalLegalBasis = "чл. 5 от Наредбата";

            // Act
            const paragraph = formatLegalBasisParagraph({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                concedentType: ConcedentType.Municipal,
                isJointProcedure: false,
                additionalLegalBasis,
            });

            // Assert
            expect(paragraph).toContain(
                "чл. 17, ал. 5 от Закона за концесиите",
            );
            expect(paragraph).toContain(
                `и във връзка с: ${additionalLegalBasis}`,
            );
        });

        it("treats a whitespace-only additional basis as empty", () => {
            // Arrange
            const additionalLegalBasis = "   ";

            // Act
            const paragraph = formatLegalBasisParagraph({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                concedentType: ConcedentType.State,
                isJointProcedure: false,
                additionalLegalBasis,
            });

            // Assert
            expect(paragraph).not.toContain("и във връзка с:");
        });
    });
});

describe("formatCommissionProtocolParagraph", () => {
    describe("success", () => {
        it("omits the „и“ conjunction when no other factual circumstances are entered", () => {
            // Arrange
            const otherFactualCircumstances = null;

            // Act
            const paragraph = formatCommissionProtocolParagraph({
                ...commissionParagraphInput,
                otherFactualCircumstances,
            });

            // Assert
            expect(paragraph).toContain(
                commissionParagraphInput.commissionProtocolNumber,
            );
            expect(paragraph).toContain("20.06.2026");
            expect(paragraph).toContain(
                commissionParagraphInput.concessionName,
            );
            expect(paragraph).toContain(
                commissionParagraphInput.commissionAppointmentAct,
            );
            expect(paragraph).toContain(
                commissionParagraphInput.commissionAppointmentGrantor,
            );
            expect(paragraph.endsWith("Министър на туризма")).toBe(true);
        });

        it("appends the „и“ conjunction and the value when other factual circumstances are entered", () => {
            // Arrange
            const otherFactualCircumstances = "постъпило становище на КЗК";

            // Act
            const paragraph = formatCommissionProtocolParagraph({
                ...commissionParagraphInput,
                otherFactualCircumstances,
            });

            // Assert
            expect(paragraph).toContain(`и ${otherFactualCircumstances}`);
        });
    });
});

describe("formatAwardIntro", () => {
    describe("success", () => {
        it("references the opening decision number and date when the procedure has one", () => {
            // Arrange
            const openingDecision = {
                kind: "openingDecision" as const,
                decisionNumber: "OD-7/2026",
                decisionDate: OPENING_DECISION_DATE,
            };

            // Act
            const intro = formatAwardIntro({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                openingDecision,
                concessionName: CONCESSION_NAME,
            });

            // Assert
            expect(intro).toContain(
                `открита с Решение № ${openingDecision.decisionNumber} от 05.03.2026 г.`,
            );
        });

        it("cites a repeat's opening act as the decision that terminated its predecessor", () => {
            // Arrange
            const openingDecision = {
                kind: "repeatTerminationDecision" as const,
                decisionNumber: "TD-3/2026",
                decisionDate: OPENING_DECISION_DATE,
            };

            // Act
            const intro = formatAwardIntro({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                openingDecision,
                concessionName: CONCESSION_NAME,
            });

            // Assert
            expect(intro).toContain(
                `открита с Решение за прекратяване и откриване на повторна процедура № ${openingDecision.decisionNumber} от 05.03.2026 г.:`,
            );
        });

        it("omits the opening decision reference when the procedure has none", () => {
            // Arrange
            const openingDecision = null;

            // Act
            const intro = formatAwardIntro({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                openingDecision,
                concessionName: CONCESSION_NAME,
            });

            // Assert
            expect(intro).not.toContain("открита с Решение");
            expect(intro.endsWith(":")).toBe(true);
        });
    });
});

describe("formatParticipant", () => {
    describe("success", () => {
        it("joins the name, registration data and the nationality's country name", () => {
            // Arrange
            const participant = {
                name: "Концесия Груп ЕООД",
                registrationData: "203456789",
                nationality: "BGR",
            };

            // Act
            const line = formatParticipant(participant);

            // Assert
            expect(line).toBe("Концесия Груп ЕООД; 203456789; България");
        });

        it("prints a legacy free-text nationality as stored", () => {
            // Arrange
            const participant = {
                name: "Концесия Груп ЕООД",
                registrationData: "203456789",
                nationality: "българска",
            };

            // Act
            const line = formatParticipant(participant);

            // Assert
            expect(line).toBe("Концесия Груп ЕООД; 203456789; българска");
        });
    });
});

describe("formatGroupMember", () => {
    describe("success", () => {
        it("joins the member name and registration data", () => {
            // Arrange
            const member = {
                name: "Партньор АД",
                registrationData: "111222333",
            };

            // Act
            const line = formatGroupMember(member);

            // Assert
            expect(line).toBe("Партньор АД; 111222333");
        });
    });
});

describe("formatConcessionValueItem", () => {
    describe("success", () => {
        it("renders the value with two decimal places and the currency", () => {
            // Arrange
            const value = 1_250_000.5;

            // Act
            const item = formatConcessionValueItem(value);

            // Assert
            expect(item).toContain("Стойност на концесията");
            expect(item).toContain("EUR");
            expect(item).toMatch(/,50\sEUR$/);
        });
    });
});

describe("formatContractSigningTerm", () => {
    describe("success", () => {
        it("renders the term in days with the rule for when it starts", () => {
            // Arrange
            const days = 30;

            // Act
            const item = formatContractSigningTerm(days);

            // Assert
            expect(item).toBe(
                `Концесионният договор да се сключи в срок: ${days} дни, който започва да тече от 15-ия ден след уведомяване на заинтересованите участници за това решение, ако срещу него не е подадена жалба; датата на влизане в сила на решението или на определението, с което е допуснато предварително изпълнение, ако срещу това решение има подадена жалба или от дата на влизане в сила на решение по жалбата.`,
            );
        });
    });
});

describe("getContractSigningSubjectText", () => {
    describe("success", () => {
        it("returns a distinct clause for every contract-signing subject", () => {
            // Arrange
            const subjects = [
                ContractSigningSubject.AwardedParticipant,
                ContractSigningSubject.ProjectCompanyArt21,
                ContractSigningSubject.PublicPrivateCompanyArt22,
            ];

            // Act
            const clauses = subjects.map((contractSigningSubject) =>
                getContractSigningSubjectText({
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                    contractSigningSubject,
                }),
            );

            // Assert
            expect(new Set(clauses).size).toBe(subjects.length);
            expect(clauses[0]).toBe("Участника, определен за концесионер");
        });
    });
});

describe("formatDecisionNumberAndDate", () => {
    describe("success", () => {
        it("renders the blank placeholder for the pre-sign version", () => {
            // Arrange
            const decisionNumber = null;
            const decisionDate = null;

            // Act
            const line = formatDecisionNumberAndDate({
                decisionNumber,
                decisionDate,
            });

            // Assert
            expect(line).toBe("№ ……….. от ………….. г.");
        });

        it("renders the number and date once the decision is signed", () => {
            // Arrange
            const decisionNumber = "CSD-42/2026";
            const decisionDate = new Date("2026-07-01T09:00:00.000Z");

            // Act
            const line = formatDecisionNumberAndDate({
                decisionNumber,
                decisionDate,
            });

            // Assert
            expect(line).toBe(`№ ${decisionNumber} от 01.07.2026 г.`);
        });
    });
});

describe("getConcessionaireSelectionDecisionDocumentFileName", () => {
    describe("success", () => {
        it("names the first-ranked concedent-signature pdf", () => {
            // Arrange & Act & Assert
            expect(
                getConcessionaireSelectionDecisionDocumentFileName(
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                ),
            ).toBe(
                "Решение за определяне на концесионер — За подпис от концедента.pdf",
            );
        });

        it("names the second-ranked concedent-signature pdf", () => {
            // Arrange & Act & Assert
            expect(
                getConcessionaireSelectionDecisionDocumentFileName(
                    ConcessionaireSelectionDecisionKind.SecondRanked,
                ),
            ).toBe(
                "Решение за определяне на концесионер на класирания на второ място участник — За подпис от концедента.pdf",
            );
        });
    });
});

describe("second-ranked decision fixed texts", () => {
    describe("success", () => {
        it("opens the legal basis with чл. 121, ал. 2 and the concedent's чл. 17 option", () => {
            // Arrange
            const additionalLegalBasis = null;

            // Act
            const paragraph = formatLegalBasisParagraph({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                concedentType: ConcedentType.State,
                isJointProcedure: false,
                additionalLegalBasis,
            });

            // Assert
            expect(paragraph).toBe(
                "На основание член 121, ал. 2 от Закона за концесиите, във връзка с чл. 17, ал. 4 от Закона за концесиите",
            );
        });

        it("notifies only the interested participants, under чл. 119, ал. 1", () => {
            // Arrange & Act
            const notificationText =
                ConcessionaireSelectionDecision.notificationTextByKind[
                    ConcessionaireSelectionDecisionKind.SecondRanked
                ];

            // Assert
            expect(notificationText).toBe(
                "Заинтересованите участници да бъдат уведомени за това решение по реда на чл. 119, ал. 1 от Закона за концесиите.",
            );
        });

        it("counts the appeal term from the notification of the interested participants", () => {
            // Arrange & Act
            const appealText =
                ConcessionaireSelectionDecision.appealTextByKind[
                    ConcessionaireSelectionDecisionKind.SecondRanked
                ];

            // Assert
            expect(appealText).toBe(
                "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от уведомяването на заинтересованите участници за това решение.",
            );
        });

        it("prints the three-line heading of the образец", () => {
            // Arrange & Act
            const lines =
                concessionaireSelectionDecisionDocumentText.secondRankTitleLines;

            // Assert
            expect(lines).toEqual([
                "РЕШЕНИЕ ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
                "НА КЛАСИРАНИЯ НА ВТОРО МЯСТО УЧАСТНИК",
                "по чл. 121, ал. 2 от Закона за концесиите",
            ]);
        });

        it("names the participant determined by this decision as the contract signatory", () => {
            // Arrange
            const contractSigningSubject =
                ContractSigningSubject.AwardedParticipant;

            // Act
            const clause = getContractSigningSubjectText({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                contractSigningSubject,
            });

            // Assert
            expect(clause).toBe(
                "Участника, определен за концесионер с това решение",
            );
        });

        it("names the second-ranked participant and the concession in the award point", () => {
            // Arrange
            const openingDecision = {
                kind: "openingDecision" as const,
                decisionNumber: "OD-7/2026",
                decisionDate: OPENING_DECISION_DATE,
            };

            // Act
            const intro = formatAwardIntro({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                openingDecision,
                concessionName: CONCESSION_NAME,
            });

            // Assert
            expect(intro).toBe(
                `Определям за концесионер класираният на второ място участник в процедурата за определяне на концесионер, открита с Решение № ${openingDecision.decisionNumber} от 05.03.2026 г. за концесия ${CONCESSION_NAME}:`,
            );
        });

        it("drops the opening-decision clause when the procedure records none", () => {
            // Arrange
            const openingDecision = null;

            // Act
            const intro = formatAwardIntro({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                openingDecision,
                concessionName: CONCESSION_NAME,
            });

            // Assert
            expect(intro).not.toContain("открита с Решение");
            expect(intro).toBe(
                `Определям за концесионер класираният на второ място участник в процедурата за определяне на концесионер за концесия ${CONCESSION_NAME}:`,
            );
        });
    });
});

describe("formatSecondRankGroundParagraph", () => {
    describe("success", () => {
        it("closes the sentence with a single full stop when no other factual circumstances are entered", () => {
            // Arrange
            const secondRankAwardReason = SecondRankAwardReason.RefusedContract;
            const otherFactualCircumstances = null;

            // Act
            const paragraph = formatSecondRankGroundParagraph({
                previousAwardDecision,
                secondRankAwardReason,
                otherFactualCircumstances,
            });

            // Assert
            expect(paragraph).toBe(
                `Във връзка с Решение на концедента № ${previousAwardDecision.decisionNumber} от 25.06.2026 г. за определяне за концесионер на класирания на първо място участник и тъй като в срока по това решение участникът, определен за концесионер: отказал е да сключи концесионен договор.`,
            );
        });

        it("appends the other factual circumstances with a single „и“ conjunction", () => {
            // Arrange
            const secondRankAwardReason = SecondRankAwardReason.MissingEvidence;
            const otherFactualCircumstances = "постъпило становище на КЗК";

            // Act
            const paragraph = formatSecondRankGroundParagraph({
                previousAwardDecision,
                secondRankAwardReason,
                otherFactualCircumstances,
            });

            // Assert
            expect(paragraph).toContain(
                getSecondRankAwardReasonText(secondRankAwardReason),
            );
            expect(paragraph.endsWith(`и ${otherFactualCircumstances}.`)).toBe(
                true,
            );
        });
    });
});

describe("getSecondRankAwardReasonText", () => {
    describe("success", () => {
        it("stores both reasons without a trailing full stop", () => {
            // Arrange
            const reasons = [
                SecondRankAwardReason.MissingEvidence,
                SecondRankAwardReason.RefusedContract,
            ];

            // Act
            const texts = reasons.map(getSecondRankAwardReasonText);

            // Assert
            expect(new Set(texts).size).toBe(reasons.length);
            for (const text of texts) {
                expect(text.endsWith(".")).toBe(false);
            }
        });
    });
});
