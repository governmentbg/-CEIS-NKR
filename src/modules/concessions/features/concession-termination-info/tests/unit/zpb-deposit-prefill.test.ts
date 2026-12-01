import { describe, expect, it } from "vitest";

import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import { extractZpbDepositPrefill } from "../../application/zpb-deposit-prefill";

const resourceGroupLabels = new Map([
    ["constructionMaterials", "Строителни материали"],
]);

function buildAnswers(
    values: PublicationFormAnswers["values"],
    repeatableInstances: PublicationFormAnswers["repeatableInstances"] = {},
): PublicationFormAnswers {
    return {
        formKey: "bg:zpb-open-concession-lot",
        providerVersion: "1",
        values,
        repeatableInstances,
    };
}

describe("extractZpbDepositPrefill", () => {
    describe("success", () => {
        it("reads the deposit, its sections and the typed resource", () => {
            // Arrange
            const answers = buildAnswers(
                {
                    "deposit.description#0": "Находище „Черни връх“",
                    "deposit.hasSection#0": "yes",
                    "deposit.sections.description#0.0": "Север",
                    "deposit.sections.description#0.1": "Юг",
                    "subsurfaceResourceGroup#0": "constructionMaterials",
                    "subsurfaceResourceType#0": "пясък и чакъл",
                },
                { "deposit.sections#0": 2 },
            );

            // Act
            const result = extractZpbDepositPrefill(
                answers,
                resourceGroupLabels,
            );

            // Assert
            expect(result).toEqual({
                depositName: "Находище „Черни връх“",
                depositSections: "Север, Юг",
                resourceType: "пясък и чакъл",
            });
        });

        it("falls back to the resource group label and ignores sections when there are none", () => {
            // Arrange
            const answers = buildAnswers(
                {
                    "deposit.description#0": "Находище",
                    "deposit.hasSection#0": "no",
                    "deposit.sections.description#0.0": "Остатък",
                    "subsurfaceResourceGroup#0": "constructionMaterials",
                },
                { "deposit.sections#0": 1 },
            );

            // Act
            const result = extractZpbDepositPrefill(
                answers,
                resourceGroupLabels,
            );

            // Assert
            expect(result).toEqual({
                depositName: "Находище",
                depositSections: null,
                resourceType: "Строителни материали",
            });
        });
    });
});
