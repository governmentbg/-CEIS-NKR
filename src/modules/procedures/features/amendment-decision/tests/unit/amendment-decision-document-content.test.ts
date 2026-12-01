import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    amendmentDecisionDocumentFileName,
    formatCorrectionNoticeApproval,
    formatNotificationText,
    getLegalBasisConcedentClause,
    getLegalBasisCorrectionText,
} from "../../documents/amendment-decision-document-content";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";

describe("getLegalBasisCorrectionText", () => {
    describe("success", () => {
        it("maps the чл. 79 correction ground to its член 79, ал. 4 и 5 clause", () => {
            // Arrange & Act
            const clause = getLegalBasisCorrectionText(
                AmendmentDecisionLegalBasis.Art79_4_5,
            );

            // Assert
            expect(clause).toBe("Член 79, ал. 4 и 5 от Закона за концесиите");
        });

        it("returns a distinct clause for every correction ground", () => {
            // Arrange
            const legalBases = [
                AmendmentDecisionLegalBasis.Art79_4_5,
                AmendmentDecisionLegalBasis.Art81_2,
                AmendmentDecisionLegalBasis.Art94_2_3,
            ];

            // Act
            const clauses = legalBases.map(getLegalBasisCorrectionText);

            // Assert
            expect(new Set(clauses).size).toBe(legalBases.length);
            for (const clause of clauses) {
                expect(clause).toContain("от Закона за концесиите");
            }
        });
    });
});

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

describe("formatCorrectionNoticeApproval", () => {
    describe("success", () => {
        it("names the concession in the first dispositive point", () => {
            // Arrange
            const concessionName = "Морски плаж Слънчев бряг - централен";

            // Act
            const point = formatCorrectionNoticeApproval(concessionName);

            // Assert
            expect(point).toBe(
                `Одобрявам Обявление за поправка на обявление за откриване на процедура за определяне на концесионер за концесия ${concessionName}.`,
            );
        });
    });
});

describe("formatNotificationText", () => {
    describe("success", () => {
        it("references only the correction notice when the documentation does not change", () => {
            // Arrange
            const procedureOfficialId = "1SP-42/2026";

            // Act
            const notification = formatNotificationText({
                procedureOfficialId,
                hasDocumentationChanges: false,
            });

            // Assert
            expect(notification).toContain(procedureOfficialId);
            expect(notification).toContain(
                "По партидата се публикува и обявлението за поправка по т. 1.",
            );
            expect(notification).not.toContain("документация за концесията");
        });

        it("references the correction notice and the amended documentation when the documentation changes", () => {
            // Arrange
            const procedureOfficialId = "1SP-43/2026";

            // Act
            const notification = formatNotificationText({
                procedureOfficialId,
                hasDocumentationChanges: true,
            });

            // Assert
            expect(notification).toContain(procedureOfficialId);
            expect(notification).toContain(
                "По партидата се публикуват и обявлението за поправка по т. 1. и поправената в съответствие с т. 2. документация за концесията.",
            );
        });
    });
});

describe("amendmentDecisionDocumentFileName", () => {
    describe("success", () => {
        it("names the single concedent-signature pdf", () => {
            // Arrange & Act & Assert
            expect(amendmentDecisionDocumentFileName).toBe(
                "Решение за поправка — За подпис от концедента.pdf",
            );
        });
    });
});
