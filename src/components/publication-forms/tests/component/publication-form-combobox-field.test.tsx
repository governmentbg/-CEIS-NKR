import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import type {
    PublicationFormAnswers,
    PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { PublicationFormRenderer } from "../../publication-form-renderer";

const comboboxNodeId = "district";
const comboboxNodeKey = `${comboboxNodeId}#0`;

const schema: PublicationFormSchema = {
    formKey: "test:combobox-field",
    providerVersion: "1",
    sections: [
        {
            id: "root",
            label: str.publicationForms.statusLabel,
            repeatable: false,
            children: [{ kind: "node", nodeId: comboboxNodeId }],
        },
    ],
    nodes: {
        [comboboxNodeId]: {
            id: comboboxNodeId,
            fieldType: "combobox",
            label: str.publicationForms.field.currency,
            repeatable: false,
            readOnly: false,
            options: [
                { value: "BGS", label: { bg: "Бургас", en: "Burgas" } },
                { value: "VAR", label: { bg: "Варна", en: "Varna" } },
            ],
        },
    },
};

function answersWith(value: string): PublicationFormAnswers {
    return {
        formKey: schema.formKey,
        providerVersion: schema.providerVersion,
        values: { [comboboxNodeKey]: value },
        repeatableInstances: {},
    };
}

describe("PublicationFormRenderer combobox field", () => {
    describe("success", () => {
        it("shows the label of the option the answer names", async () => {
            // Arrange
            const { container, getByRole } = renderWithLocalization(
                <PublicationFormRenderer
                    answers={answersWith("VAR")}
                    schema={schema}
                />,
            );

            // Act
            const combobox = getByRole("combobox");

            // Assert
            expect(combobox).toHaveValue("Варна");
            await expectNoAccessibilityViolations(container);
        });

        it("shows an answer that is no option as it is rather than an empty field", () => {
            // Arrange
            const { getByRole } = renderWithLocalization(
                <PublicationFormRenderer
                    answers={answersWith("Област Бургас")}
                    schema={schema}
                />,
            );

            // Act
            const combobox = getByRole("combobox");

            // Assert
            expect(combobox).toHaveValue("Област Бургас");
        });
    });
});
