import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    formatApprovalActClause,
    formatBulgarianDate,
    getAnnouncementTypeText,
    getLegalBasisConcedentClause,
    getOpeningDecisionDocumentFileName,
} from "../../documents/opening-decision-document-content";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";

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

describe("getAnnouncementTypeText", () => {
    describe("success", () => {
        it("renders the чл. 72, ал. 2, т. 3 clause for a national announcement", () => {
            // Arrange & Act
            const textValue = getAnnouncementTypeText(
                OpeningDecisionAnnouncementType.National,
            );

            // Assert
            expect(textValue).toContain("чл. 72, ал. 2, т. 3");
        });
    });
});

describe("getOpeningDecisionDocumentFileName", () => {
    describe("success", () => {
        it("returns a distinct .pdf file name per document type", () => {
            // Arrange
            const types = [
                OpeningDecisionDocumentType.PreliminaryControl,
                OpeningDecisionDocumentType.CouncilApproval,
                OpeningDecisionDocumentType.ConcedentSignature,
            ];

            // Act
            const names = types.map((type) =>
                getOpeningDecisionDocumentFileName(
                    type,
                    ConcedentType.Municipal,
                ),
            );

            // Assert
            for (const name of names) {
                expect(name.endsWith(".pdf")).toBe(true);
            }
            expect(new Set(names).size).toBe(types.length);
        });

        it("names the council-approval document after the Council of Ministers for a state concedent", () => {
            // Arrange & Act
            const name = getOpeningDecisionDocumentFileName(
                OpeningDecisionDocumentType.CouncilApproval,
                ConcedentType.State,
            );

            // Assert
            expect(name).toBe(
                "Решение за откриване — За одобрение от Министерския съвет.pdf",
            );
        });

        it("names the council-approval document after the municipal council for a municipal concedent", () => {
            // Arrange & Act
            const name = getOpeningDecisionDocumentFileName(
                OpeningDecisionDocumentType.CouncilApproval,
                ConcedentType.Municipal,
            );

            // Assert
            expect(name).toBe(
                "Решение за откриване — За одобрение от Общинския съвет.pdf",
            );
        });

        it.each([
            OpeningDecisionDocumentType.PreliminaryControl,
            OpeningDecisionDocumentType.ConcedentSignature,
        ])(
            "names the %s document the same for both concedent types",
            (type) => {
                // Arrange & Act
                const stateName = getOpeningDecisionDocumentFileName(
                    type,
                    ConcedentType.State,
                );
                const municipalName = getOpeningDecisionDocumentFileName(
                    type,
                    ConcedentType.Municipal,
                );

                // Assert
                expect(stateName).toBe(municipalName);
            },
        );
    });
});

describe("formatBulgarianDate", () => {
    describe("success", () => {
        it("formats a date as DD.MM.YYYY in the Europe/Sofia time zone", () => {
            // Arrange
            const date = new Date("2026-07-01T00:00:00.000Z");

            // Act
            const formatted = formatBulgarianDate(date);

            // Assert
            expect(formatted).toBe("01.07.2026");
        });
    });
});

describe("formatApprovalActClause", () => {
    describe("success", () => {
        it("includes the authority, number and formatted date", () => {
            // Arrange
            const approvalAct = {
                authority: "Общински съвет Пловдив",
                number: "RA-123/2026",
                date: new Date("2026-07-01T00:00:00.000Z"),
            };

            // Act
            const clause = formatApprovalActClause(approvalAct);

            // Assert
            expect(clause).toBe(
                "Проектът на решението е одобрен от Общински съвет Пловдив — Решение № RA-123/2026 от 01.07.2026 г.",
            );
        });
    });
});
