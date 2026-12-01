import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    formatAppealText,
    formatApprovalActClause,
    formatContractEntryConditionText,
    formatNewProcedureOrderText,
    formatTerminationText,
    getFollowUpProcedureLegalBasis,
    getRepeatProcedureConditionText,
    getTerminationDecisionDocumentFileName,
    getTerminationDecisionDocumentTitle,
    type TerminationPublishedNoticeView,
    terminationDecisionDocumentText,
} from "../../documents/termination-decision-document-content";
import { RepeatProcedureConditionType } from "../../domain/repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";
import { getTerminationLegalBasisText } from "../../domain/termination-legal-basis-text";

describe("getTerminationLegalBasisText", () => {
    describe("success", () => {
        it("renders every basis as its full statutory clause", () => {
            // Arrange
            const bases = Object.values(TerminationLegalBasis);

            // Act
            const clauses = bases.map(getTerminationLegalBasisText);

            // Assert
            expect(new Set(clauses).size).toBe(bases.length);
            expect(
                clauses.every((clause) => clause.startsWith("Член 117, ал. ")),
            ).toBe(true);
            expect(
                clauses.every((clause) =>
                    clause.includes("от Закона за концесиите – "),
                ),
            ).toBe(true);
        });

        it("cites art. 102, paras. 1-3 for the non-compliant-tender basis", () => {
            // Arrange
            const basis = TerminationLegalBasis.Art117_1_2_Art102_1_3;

            // Act
            const clause = getTerminationLegalBasisText(basis);

            // Assert
            expect(clause).toBe(
                "Член 117, ал. 1, т. 2 във връзка с чл. 102, ал. 1-3 от Закона за концесиите – съдържанието на нито една оферта не отговаря на изискванията, определени с документацията за концесията",
            );
        });

        it("cites art. 115a, paras. 1 and 2, item 1 for the exceptional-innovation basis", () => {
            // Arrange
            const basis = TerminationLegalBasis.Art117_1_7_Art115a_1_2_1;

            // Act
            const clause = getTerminationLegalBasisText(basis);

            // Assert
            expect(clause).toContain(
                "Член 117, ал. 1, т. 7, във връзка с чл. 115а, ал. 1 и 2, т. 1 от Закона за концесиите",
            );
        });
    });
});

describe("getFollowUpProcedureLegalBasis", () => {
    describe("success", () => {
        it("returns the art. 118 para. 2 clause for a new procedure", () => {
            // Arrange
            const decisionType =
                TerminationDecisionType.TerminateAndNewProcedure;

            // Act
            const clause = getFollowUpProcedureLegalBasis(decisionType);

            // Assert
            expect(clause).toBe("Член 118, ал. 2 от Закона за концесиите");
        });

        it("returns the art. 118 para. 3 clause for a repeat procedure", () => {
            // Arrange
            const decisionType =
                TerminationDecisionType.TerminateAndRepeatProcedure;

            // Act
            const clause = getFollowUpProcedureLegalBasis(decisionType);

            // Assert
            expect(clause).toBe("Член 118, ал. 3 от Закона за концесиите");
        });

        it("returns null for a plain termination", () => {
            // Arrange
            const decisionType = TerminationDecisionType.TerminateOnly;

            // Act
            const clause = getFollowUpProcedureLegalBasis(decisionType);

            // Assert
            expect(clause).toBeNull();
        });
    });
});

describe("formatApprovalActClause", () => {
    describe("success", () => {
        it("names the approving body and its decision number and date", () => {
            // Arrange
            const authority = "Общински съвет — Варна";
            const number = "1234-5";

            // Act
            const clause = formatApprovalActClause({
                authority,
                number,
                date: new Date("2025-07-11T09:00:00.000Z"),
            });

            // Assert
            expect(clause).toBe(
                `${authority}, Решение № ${number} от 11.07.2025 г.`,
            );
        });
    });
});

describe("formatTerminationText", () => {
    describe("success", () => {
        it("cites a repeat's opening act as the decision that terminated its predecessor", () => {
            // Arrange
            const decisionNumber = "РД-20";

            // Act
            const text = formatTerminationText({
                openingDecision: {
                    kind: "repeatTerminationDecision",
                    decisionNumber,
                    decisionDate: new Date("2025-07-11T09:00:00.000Z"),
                },
                openingNotice: null,
                correctionNotices: [],
            });

            // Assert
            expect(text).toBe(
                `Прекратявам процедурата за определяне на концесионер, открита с Решение за прекратяване и откриване на повторна процедура № ${decisionNumber} от 11.07.2025 г.`,
            );
        });

        it("cites the opening decision, the opening notice and every correction notice", () => {
            // Arrange
            const decisionNumber = "РД-15";
            const openingPublicationNumber = "F-000012";
            const correctionPublicationNumber = "F-000015";

            // Act
            const text = formatTerminationText({
                openingDecision: {
                    kind: "openingDecision",
                    decisionNumber,
                    decisionDate: new Date("2025-07-11T09:00:00.000Z"),
                },
                openingNotice: {
                    publicationNumber: openingPublicationNumber,
                    publishedAt: new Date("2025-07-12T09:00:00.000Z"),
                },
                correctionNotices: [
                    {
                        publicationNumber: correctionPublicationNumber,
                        publishedAt: new Date("2025-08-01T09:00:00.000Z"),
                    },
                ],
            });

            // Assert
            expect(text).toBe(
                `Прекратявам процедурата за определяне на концесионер, открита с Решение № ${decisionNumber} от 11.07.2025 г., за която е публикувано обявление № ${openingPublicationNumber} от 12.07.2025 г. и обявление за поправка № ${correctionPublicationNumber} от 01.08.2025 г.`,
            );
        });

        it("omits the correction notice clause when no corrigendum is published", () => {
            // Arrange
            const correctionNotices: TerminationPublishedNoticeView[] = [];

            // Act
            const text = formatTerminationText({
                openingDecision: {
                    kind: "openingDecision",
                    decisionNumber: "РД-15",
                    decisionDate: new Date("2025-07-11T09:00:00.000Z"),
                },
                openingNotice: {
                    publicationNumber: "F-000012",
                    publishedAt: new Date("2025-07-12T09:00:00.000Z"),
                },
                correctionNotices,
            });

            // Assert
            expect(text).not.toContain("обявление за поправка");
        });

        it("closes the sentence on the opening decision date when no notice is published", () => {
            // Arrange
            const openingNotice = null;

            // Act
            const text = formatTerminationText({
                openingDecision: {
                    kind: "openingDecision",
                    decisionNumber: "РД-15",
                    decisionDate: new Date("2025-07-11T09:00:00.000Z"),
                },
                openingNotice,
                correctionNotices: [],
            });

            // Assert
            expect(text).toBe(
                "Прекратявам процедурата за определяне на концесионер, открита с Решение № РД-15 от 11.07.2025 г.",
            );
        });

        it("omits the decision and notice clauses when nothing is published yet", () => {
            // Arrange
            const openingDecision = null;

            // Act
            const text = formatTerminationText({
                openingDecision,
                openingNotice: null,
                correctionNotices: [],
            });

            // Assert
            expect(text).toBe(
                "Прекратявам процедурата за определяне на концесионер.",
            );
        });

        it("cites a TED notice by its Official Journal publication number", () => {
            // Arrange
            const publicationNumber = "00123456-2025";

            // Act
            const text = formatTerminationText({
                openingDecision: null,
                openingNotice: {
                    publicationNumber,
                    publishedAt: new Date("2025-07-12T09:00:00.000Z"),
                },
                correctionNotices: [],
            });

            // Assert
            expect(text).toContain(
                `за която е публикувано обявление № ${publicationNumber} от 12.07.2025 г.`,
            );
        });

        it("cites an opening notice by its publication date alone when it carries no publication number", () => {
            // Arrange
            const openingNotice = {
                publicationNumber: null,
                publishedAt: new Date("2025-07-12T09:00:00.000Z"),
            };

            // Act
            const text = formatTerminationText({
                openingDecision: null,
                openingNotice,
                correctionNotices: [],
            });

            // Assert
            expect(text).toContain("за която е публикувано обявление от ");
            expect(text).not.toContain("№");
        });
    });
});

describe("formatNewProcedureOrderText", () => {
    describe("success", () => {
        it("orders the new procedure under its own concession name", () => {
            // Arrange
            const newProcedureConcessionName = "Пристанище Бургас";

            // Act
            const text = formatNewProcedureOrderText(
                newProcedureConcessionName,
            );

            // Assert
            expect(text).toBe(
                `Нареждам да се проведе нова процедура за определяне на концесионер „${newProcedureConcessionName}“.`,
            );
        });
    });
});

describe("getRepeatProcedureConditionText", () => {
    describe("success", () => {
        it("renders the terminated-conditions option as the template's full sentence", () => {
            // Arrange
            const conditionType =
                RepeatProcedureConditionType.SameConditionsExceptDeadlines;

            // Act
            const text = getRepeatProcedureConditionText(conditionType);

            // Assert
            expect(text).toBe(
                "Повторната процедура да се проведе при условията на прекратената с това решение процедура за определяне на концесионер, с изключение на сроковете за провеждане й, които са определени в Обявлението за провеждане на повторна процедура.",
            );
        });

        it("points the approved-changes option at the changes item of the decision", () => {
            // Arrange
            const conditionType =
                RepeatProcedureConditionType.WithApprovedChanges;

            // Act
            const text = getRepeatProcedureConditionText(conditionType);

            // Assert
            expect(text).toContain("одобрените с т. 4 промени");
        });
    });
});

describe("formatContractEntryConditionText", () => {
    describe("success", () => {
        it("joins the condition and its term", () => {
            // Arrange
            const condition = "Влизане в сила на подробния устройствен план";
            const term = "6 месеца от подписване на договора";

            // Act
            const text = formatContractEntryConditionText({ condition, term });

            // Assert
            expect(text).toBe(`${condition} в срок ${term}`);
        });
    });
});

describe("formatAppealText", () => {
    describe("success", () => {
        it("appends the new-procedure notice deadline for a new procedure", () => {
            // Act
            const text = formatAppealText(
                TerminationDecisionType.TerminateAndNewProcedure,
            );

            // Assert
            expect(text).toBe(
                `${terminationDecisionDocumentText.appeal} ${terminationDecisionDocumentText.appealNewProcedureAppend}`,
            );
            expect(text).toContain("нова процедура в НКР");
        });

        it("appends the repeat-procedure notice deadline for a repeat procedure", () => {
            // Act
            const text = formatAppealText(
                TerminationDecisionType.TerminateAndRepeatProcedure,
            );

            // Assert
            expect(text).toBe(
                `${terminationDecisionDocumentText.appeal} ${terminationDecisionDocumentText.appealRepeatProcedureAppend}`,
            );
            expect(text).toContain("повторна процедура в НКР");
        });

        it("closes the base appeal sentence for a plain termination", () => {
            // Act
            const text = formatAppealText(
                TerminationDecisionType.TerminateOnly,
            );

            // Assert
            expect(text).toBe(`${terminationDecisionDocumentText.appeal}.`);
            expect(text).not.toContain("НКР");
        });
    });
});

describe("getTerminationDecisionDocumentFileName", () => {
    describe("success", () => {
        it("returns a distinct pdf file name for each of the two document types", () => {
            // Arrange
            const types = Object.values(TerminationDecisionDocumentType);

            // Act
            const fileNames = types.map((type) =>
                getTerminationDecisionDocumentFileName(
                    type,
                    ConcedentType.Municipal,
                    TerminationDecisionType.TerminateOnly,
                ),
            );

            // Assert
            expect(types).toHaveLength(2);
            expect(new Set(fileNames).size).toBe(2);
            expect(
                fileNames.every((fileName) => fileName.endsWith(".pdf")),
            ).toBe(true);
        });

        it("names the council-approval document after the Council of Ministers for a state concedent", () => {
            // Arrange & Act
            const fileName = getTerminationDecisionDocumentFileName(
                TerminationDecisionDocumentType.CouncilApproval,
                ConcedentType.State,
                TerminationDecisionType.TerminateOnly,
            );

            // Assert
            expect(fileName).toBe(
                "Решение за прекратяване — За одобрение от Министерския съвет.pdf",
            );
        });

        it("names the council-approval document after the municipal council for a municipal concedent", () => {
            // Arrange & Act
            const fileName = getTerminationDecisionDocumentFileName(
                TerminationDecisionDocumentType.CouncilApproval,
                ConcedentType.Municipal,
                TerminationDecisionType.TerminateOnly,
            );

            // Assert
            expect(fileName).toBe(
                "Решение за прекратяване — За одобрение от Общинския съвет.pdf",
            );
        });

        it("names the concedent-signature document the same for both concedent types", () => {
            // Arrange & Act
            const stateName = getTerminationDecisionDocumentFileName(
                TerminationDecisionDocumentType.ConcedentSignature,
                ConcedentType.State,
                TerminationDecisionType.TerminateOnly,
            );
            const municipalName = getTerminationDecisionDocumentFileName(
                TerminationDecisionDocumentType.ConcedentSignature,
                ConcedentType.Municipal,
                TerminationDecisionType.TerminateOnly,
            );

            // Assert
            expect(stateName).toBe(municipalName);
        });
    });
});

describe("getTerminationDecisionDocumentTitle", () => {
    describe("success", () => {
        it.each([
            [
                null,
                "РЕШЕНИЕ ЗА ПРЕКРАТЯВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
            ],
            [
                TerminationDecisionType.TerminateOnly,
                "РЕШЕНИЕ ЗА ПРЕКРАТЯВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
            ],
            [
                TerminationDecisionType.TerminateAndRepeatProcedure,
                "РЕШЕНИЕ ЗА ПРЕКРАТЯВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР И ОТКРИВАНЕ НА ПОВТОРНА ПРОЦЕДУРА",
            ],
            [
                TerminationDecisionType.TerminateAndNewProcedure,
                "РЕШЕНИЕ ЗА ПРЕКРАТЯВАНЕ НА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР И ОТКРИВАНЕ НА НОВА ПРОЦЕДУРА",
            ],
        ])("titles a %s decision by its type", (type, expectedTitle) => {
            // Arrange & Act
            const title = getTerminationDecisionDocumentTitle(type);

            // Assert
            expect(title).toBe(expectedTitle);
        });
    });
});

describe("getTerminationDecisionDocumentFileName by decision type", () => {
    describe("success", () => {
        it.each([
            [null, "Решение за прекратяване"],
            [
                TerminationDecisionType.TerminateAndRepeatProcedure,
                "Решение за прекратяване и откриване на повторна процедура",
            ],
            [
                TerminationDecisionType.TerminateAndNewProcedure,
                "Решение за прекратяване и откриване на нова процедура",
            ],
        ])(
            "prefixes every document of a %s decision with its name",
            (type, expectedPrefix) => {
                // Arrange & Act
                const signatureName = getTerminationDecisionDocumentFileName(
                    TerminationDecisionDocumentType.ConcedentSignature,
                    ConcedentType.State,
                    type,
                );
                const stateApprovalName =
                    getTerminationDecisionDocumentFileName(
                        TerminationDecisionDocumentType.CouncilApproval,
                        ConcedentType.State,
                        type,
                    );
                const municipalApprovalName =
                    getTerminationDecisionDocumentFileName(
                        TerminationDecisionDocumentType.CouncilApproval,
                        ConcedentType.Municipal,
                        type,
                    );

                // Assert
                expect(signatureName).toBe(
                    `${expectedPrefix} — За подпис от концедента.pdf`,
                );
                expect(stateApprovalName).toBe(
                    `${expectedPrefix} — За одобрение от Министерския съвет.pdf`,
                );
                expect(municipalApprovalName).toBe(
                    `${expectedPrefix} — За одобрение от Общинския съвет.pdf`,
                );
            },
        );
    });
});
