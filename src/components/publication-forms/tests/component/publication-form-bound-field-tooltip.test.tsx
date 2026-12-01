import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import {
    BgPublicationFormKey,
    type PublicationFormAnswers,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { PublicationFormRenderer } from "../../publication-form-renderer";

const boundNodeId = "bound-field";
const editableNodeId = "editable-field";
const boundNodeKey = `${boundNodeId}#0`;
const noticeTooltip =
    "Полето се попълва автоматично от раздел „Основни данни“ и е само за четене в това обявление. За да го промените, редактирайте раздел „Основни данни“.";
const formTooltip =
    "Полето се попълва автоматично от раздел „Основни данни“ и е само за четене в този формуляр. За да го промените, редактирайте раздел „Основни данни“.";
const concedentNameTooltip =
    "Полето се попълва автоматично с наименованието на концедента от профила му и е само за четене в това обявление. Наименованието на концедента може да бъде променено само от системен администратор.";

const openingDecisionTooltip =
    "Полето се попълва автоматично от решението за откриване на процедурата и е само за четене в това обявление. За да го промените, редактирайте решението в стъпка „Откриване“.";

const schema: PublicationFormSchema = {
    formKey: "test:bound-field-tooltip",
    providerVersion: "1",
    sections: [
        {
            id: "root",
            label: str.publicationForms.statusLabel,
            repeatable: false,
            children: [
                { kind: "node", nodeId: boundNodeId },
                { kind: "node", nodeId: editableNodeId },
            ],
        },
    ],
    nodes: {
        [boundNodeId]: {
            id: boundNodeId,
            fieldType: "text",
            label: str.publicationForms.field.currency,
            repeatable: false,
            readOnly: false,
        },
        [editableNodeId]: {
            id: editableNodeId,
            fieldType: "text",
            label: str.publicationForms.field.unit,
            repeatable: false,
            readOnly: false,
        },
    },
};

const boundRadioNodeId = "bound-radio";
const boundRadioNodeKey = `${boundRadioNodeId}#0`;
const radioOptions = [
    { value: "yes", label: { bg: "Да", en: "Yes" } },
    { value: "no", label: { bg: "Не", en: "No" } },
] as const;
const radioSchema: PublicationFormSchema = {
    ...schema,
    sections: [
        {
            ...schema.sections[0],
            children: [{ kind: "node", nodeId: boundRadioNodeId }],
        },
    ],
    nodes: {
        [boundRadioNodeId]: {
            id: boundRadioNodeId,
            fieldType: "radio",
            label: str.publicationForms.field.currency,
            repeatable: false,
            readOnly: false,
            options: radioOptions,
        },
    },
};

const answers: PublicationFormAnswers = {
    formKey: schema.formKey,
    providerVersion: schema.providerVersion,
    values: { [boundNodeKey]: "EUR" },
    repeatableInstances: {},
};

describe("PublicationFormRenderer bound field tooltips", () => {
    describe("success", () => {
        it("calls a regular publication an announcement", async () => {
            // Arrange
            const { container, getByLabelText, queryAllByLabelText } =
                renderWithLocalization(
                    <PublicationFormRenderer
                        answers={answers}
                        boundFieldSources={{ [boundNodeKey]: "basicData" }}
                        readOnlyNodeKeys={[boundNodeKey]}
                        schema={schema}
                    />,
                );

            // Act
            const tooltipTrigger = getByLabelText(noticeTooltip);

            // Assert
            expect(tooltipTrigger).toBeVisible();
            expect(queryAllByLabelText(noticeTooltip)).toHaveLength(1);
            await expectNoAccessibilityViolations(container);
        });

        it("tells that only an administrator changes the concedent name", async () => {
            // Arrange
            const { getByLabelText, queryByLabelText } = renderWithLocalization(
                <PublicationFormRenderer
                    answers={answers}
                    boundFieldSources={{ [boundNodeKey]: "concedentName" }}
                    readOnlyNodeKeys={[boundNodeKey]}
                    schema={schema}
                />,
            );

            // Act
            const tooltipTrigger = getByLabelText(concedentNameTooltip);

            // Assert
            expect(tooltipTrigger).toBeVisible();
            expect(queryByLabelText(noticeTooltip)).not.toBeInTheDocument();
        });

        it("points an answer taken from the opening decision to the opening step", async () => {
            // Arrange
            const { getByLabelText, queryByLabelText } = renderWithLocalization(
                <PublicationFormRenderer
                    answers={answers}
                    boundFieldSources={{ [boundNodeKey]: "openingDecision" }}
                    readOnlyNodeKeys={[boundNodeKey]}
                    schema={schema}
                />,
            );

            // Act
            const tooltipTrigger = getByLabelText(openingDecisionTooltip);

            // Assert
            expect(tooltipTrigger).toBeVisible();
            expect(queryByLabelText(noticeTooltip)).not.toBeInTheDocument();
        });

        it("keeps the static options of a bound radio", async () => {
            // Arrange
            const selectedOption = radioOptions[0];
            const radioAnswers: PublicationFormAnswers = {
                ...answers,
                values: { [boundRadioNodeKey]: selectedOption.value },
            };
            const { container, getAllByRole, getByLabelText } =
                renderWithLocalization(
                    <PublicationFormRenderer
                        answers={radioAnswers}
                        boundFieldSources={{
                            [boundRadioNodeKey]: "basicData",
                        }}
                        readOnlyNodeKeys={[boundRadioNodeKey]}
                        schema={radioSchema}
                    />,
                );

            // Act
            const radios = getAllByRole("radio");

            // Assert
            expect(radios).toHaveLength(radioOptions.length);
            expect(radios[0]).toHaveAccessibleName(selectedOption.label.bg);
            expect(radios[0]).toBeChecked();
            expect(radios[0]).toHaveAttribute("aria-disabled", "true");
            expect(getByLabelText(noticeTooltip)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it.each([
            BgPublicationFormKey.ZpbOpenConcessionLot,
            BgPublicationFormKey.ZvOpenConcessionLot,
        ])("calls %s publication a form", (formKey) => {
            // Arrange
            const formSchema = { ...schema, formKey };
            const formAnswers = { ...answers, formKey };
            const { getByLabelText, queryByLabelText } = renderWithLocalization(
                <PublicationFormRenderer
                    answers={formAnswers}
                    boundFieldSources={{ [boundNodeKey]: "basicData" }}
                    readOnlyNodeKeys={[boundNodeKey]}
                    schema={formSchema}
                />,
            );

            // Act
            const tooltipTrigger = getByLabelText(formTooltip);

            // Assert
            expect(tooltipTrigger).toBeVisible();
            expect(queryByLabelText(noticeTooltip)).not.toBeInTheDocument();
        });
    });
});
