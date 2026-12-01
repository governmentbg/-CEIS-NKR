import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import type { ConcessionaireSelectionDecisionView } from "../../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { updateConcessionaireSelectionDecisionDataAction } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";
import { ConcessionaireSelectionDecisionDataForm } from "../../components/concessionaire-selection-decision-data-form";
import { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../../domain/concessionaire-selection-decision-status";
import { ContractSigningSubject } from "../../domain/contract-signing-subject";
import { SecondRankAwardReason } from "../../domain/second-rank-award-reason";

// The form's Server Action reaches authorization and the database; these tests
// only render, so it is stubbed.
vi.mock(
    "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action",
    () => ({ updateConcessionaireSelectionDecisionDataAction: vi.fn() }),
);

const previousAwardDecisionLabel =
    "Предходно решение за определяне на концесионер";
const secondRankGroundTitle =
    "Основание за определяне на класирания на второ място участник";
const improvementConditionTitle = "Условие за подобряване на предложенията";
const improvementConditionsLabel =
    "Условие за подобряване на предложенията по критериите за възлагане";
const refusedContractOption = "отказал е да сключи концесионен договор";
const commissionTitle = "Основание въз основа на протокола на комисията";
const concessionValueLabel = "Стойност на концесията (EUR)";
// The repeater rows mark themselves required through a visually hidden suffix
// that lands in the accessible name, so they are matched by prefix.
const technicalFunctionalRequirementLabel =
    /^Техническо и функционално изискване/;
const legalRequirementLabel = /^Правно изискване/;
const contractSigningTermLabel =
    "Срок за сключване на договора (дни, който започва да тече от 15-ия ден след уведомяване на заинтересованите участници за това решение, ако срещу него не е подадена жалба; датата на влизане в сила на решението или на определението, с което е допуснато предварително изпълнение, ако срещу това решение има подадена жалба или от дата на влизане в сила на решение по жалбата)";
const yesOption = "Да";
const saveLabel = "Запази";

function buildDecision(
    overrides: Partial<ConcessionaireSelectionDecisionView["decision"]> = {},
): ConcessionaireSelectionDecisionView["decision"] {
    const kind =
        overrides.kind ?? ConcessionaireSelectionDecisionKind.SecondRanked;

    return {
        id: "00000000-0000-0000-0000-000000000001",
        kind,
        status: ConcessionaireSelectionDecisionStatus.Draft,
        isSigned: false,
        isDeletable: true,
        legalBasisBase:
            ConcessionaireSelectionDecision.legalBasisBaseByKind[kind],
        legalBasisArt17: "чл. 17, ал. 4 от Закона за концесиите",
        notificationText:
            ConcessionaireSelectionDecision.notificationTextByKind[kind],
        appealText: ConcessionaireSelectionDecision.appealTextByKind[kind],
        concessionName: "Морски плаж Слънчев бряг - централен",
        grantorTitle: "Министър на туризма",
        isOpenedByRepeatTerminationDecision: false,
        openingDecisionNumber: "OD-7/2026",
        openingDecisionDate: new Date("2026-03-05T09:00:00.000Z"),
        previousAwardDecisionNumber: "CSD-42/2026",
        previousAwardDecisionDate: new Date("2026-06-25T09:00:00.000Z"),
        additionalLegalBasis: null,
        commissionProtocolNumber: null,
        commissionProtocolDate: null,
        commissionAppointmentAct: null,
        otherFactualCircumstances: null,
        awardedParticipant: {
            name: "Второ Класиран ЕООД",
            registrationData: "204567890",
            nationality: "BGR",
            isGroup: false,
            groupMembers: [],
            groupRepresentative: null,
        },
        technicalFunctionalRequirements: [],
        concessionValue: null,
        otherFinancialEconomicRequirements: [],
        legalRequirements: [],
        secondRankAwardReason: SecondRankAwardReason.RefusedContract,
        improvementConditionRequired: false,
        improvementConditions: null,
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        contractSigningTermDays: 30,
        additionalDispositiveItems: [],
        motives: "Мотиви за издаване на решението",
        signatoryName: "Иван Петров",
        signedDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

describe("ConcessionaireSelectionDecisionDataForm", () => {
    describe("success", () => {
        it("renders the second-place field groups accessibly", async () => {
            // Arrange
            const decision = buildDecision();

            // Act
            const { container, getByText, getByRole } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(getByText(secondRankGroundTitle)).toBeVisible();
            expect(getByText(improvementConditionTitle)).toBeVisible();
            expect(
                getByRole("radio", { name: refusedContractOption }),
            ).toBeChecked();
            expect(getByText(previousAwardDecisionLabel)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("names a repeat's opening act after the predecessor's termination decision", async () => {
            // Arrange
            const decision = buildDecision({
                isOpenedByRepeatTerminationDecision: true,
            });

            // Act
            const { container, getByText } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(
                getByText(
                    "Решение за прекратяване и откриване на повторна процедура",
                ),
            ).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("hides the commission block on a second-place decision", () => {
            // Arrange
            const decision = buildDecision();

            // Act
            const { queryByText } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(queryByText(commissionTitle)).toBeNull();
        });

        it("offers the specification fields on a second-place decision", () => {
            // Arrange
            const decision = buildDecision({
                technicalFunctionalRequirements: ["Изискване 1"],
                concessionValue: 980_000.75,
                legalRequirements: ["Правно изискване 1"],
            });

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(
                getByRole("textbox", { name: concessionValueLabel }),
            ).toHaveValue("980000,75");
            expect(
                getByRole("textbox", {
                    name: technicalFunctionalRequirementLabel,
                }),
            ).toHaveValue("Изискване 1");
            expect(
                getByRole("textbox", { name: legalRequirementLabel }),
            ).toHaveValue("Правно изискване 1");
        });

        it("hides the condition text while no improvement condition is set", () => {
            // Arrange
            const decision = buildDecision({
                improvementConditionRequired: false,
            });

            // Act
            const { queryByRole } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(
                queryByRole("textbox", { name: improvementConditionsLabel }),
            ).toBeNull();
        });

        it("shows the condition text once the improvement condition is set", () => {
            // Arrange
            const decision = buildDecision({
                improvementConditionRequired: true,
                improvementConditions: "Подобряване на предложенията.",
            });

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(
                getByRole("radio", { name: yesOption, checked: true }),
            ).toBeVisible();
            expect(
                getByRole("textbox", { name: improvementConditionsLabel }),
            ).toHaveValue(decision.improvementConditions);
        });

        it("keeps the previous-award reference off a first-ranked decision", () => {
            // Arrange
            const decision = buildDecision({
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                commissionProtocolNumber: "12",
                commissionProtocolDate: new Date("2026-06-20T09:00:00.000Z"),
                commissionAppointmentAct: "Заповед № 5 от 01.06.2026 г.",
                technicalFunctionalRequirements: ["Изискване 1"],
                concessionValue: 1_250_000.5,
                legalRequirements: ["Правно изискване 1"],
                secondRankAwardReason: null,
                improvementConditionRequired: null,
            });

            // Act
            const { getByText, queryByText } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );

            // Assert
            expect(getByText(commissionTitle)).toBeVisible();
            expect(queryByText(previousAwardDecisionLabel)).toBeNull();
            expect(queryByText(secondRankGroundTitle)).toBeNull();
        });

        it.each([
            ConcessionaireSelectionDecisionKind.FirstRanked,
            ConcessionaireSelectionDecisionKind.SecondRanked,
        ])(
            "labels the contract term with the full start rule on a %s decision",
            (kind) => {
                // Arrange
                const decision = buildDecision({ kind });

                // Act
                const { getByRole } = renderWithLocalization(
                    <ConcessionaireSelectionDecisionDataForm
                        decision={decision}
                    />,
                );

                // Assert
                expect(
                    getByRole("textbox", { name: contractSigningTermLabel }),
                ).toBeVisible();
            },
        );

        it("shows a row error on the filled row that follows an empty one", async () => {
            // Arrange
            const decision = buildDecision({
                technicalFunctionalRequirements: ["", "Изискване 2"],
                legalRequirements: ["Правно изискване 1"],
            });
            vi.mocked(
                updateConcessionaireSelectionDecisionDataAction,
            ).mockResolvedValue(
                failure({
                    kind: failureKind.validation,
                    messageKeyword: str.core.validation.invalid,
                    issues: [
                        {
                            path: ["technicalFunctionalRequirements", 0],
                            messageKeyword: `${str.core.validation.maxLength}|max:${StringType.Text8000}`,
                        },
                    ],
                }),
            );
            const user = userEvent.setup();
            const { getAllByRole, getByRole } = renderWithLocalization(
                <ConcessionaireSelectionDecisionDataForm decision={decision} />,
            );
            const [emptyRow, filledRow] = getAllByRole("textbox", {
                name: technicalFunctionalRequirementLabel,
            });

            // Act
            await user.click(getByRole("button", { name: saveLabel }));

            // Assert
            await waitFor(() =>
                expect(filledRow).toHaveAttribute("aria-invalid", "true"),
            );
            expect(emptyRow).not.toHaveAttribute("aria-invalid");
        });
    });
});
