import { describe, expect, it } from "vitest";

import {
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { PublicConcessionSubcontractingContractsSection } from "../../components/public-concession-subcontracting-contracts-section";
import { PublicConcessionSubcontractingContractStatus } from "../../domain/public-concession-detail-query";
import type { PublicConcessionSubcontractingContract } from "../../infrastructure/models/public-concession-detail-read-models";

const sectionTitle = "Договори за подизпълнение";
const terminatedStatusLabel = "Прекратен";
const countryLabel = "Държава на установяване на подизпълнителя";
const bulgariaName = "България";
const namedInApplicationLabel = "Подизпълнителят е посочен в заявлението";
const yesLabel = "Да";
const activitiesLabel =
    "Дейности от предмета на концесията, възложени с договора";
const termLabel = "Срок на договора";

function buildContract(
    overrides: Partial<PublicConcessionSubcontractingContract> = {},
): PublicConcessionSubcontractingContract {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        status: PublicConcessionSubcontractingContractStatus.Active,
        contractNumber: "СП-1",
        signedDate: new Date("2025-03-01T00:00:00.000Z"),
        providedToConcedentDate: new Date("2025-03-05T00:00:00.000Z"),
        effectiveDate: new Date("2025-03-10T00:00:00.000Z"),
        termInMonths: 24,
        subcontractorName: "Строител ЕООД",
        subcontractorCountryCode: null,
        subcontractorRegister: null,
        subcontractorNamedInApplication: null,
        activities: [],
        ...overrides,
    };
}

function SectionHarness({
    contracts,
}: {
    readonly contracts: readonly PublicConcessionSubcontractingContract[];
}) {
    const t = useTranslator();
    const locale = useLocale();

    return (
        <PublicConcessionSubcontractingContractsSection
            contracts={contracts}
            locale={locale}
            t={t}
        />
    );
}

function fieldValueText(
    getByText: (text: string) => HTMLElement,
    label: string,
) {
    return getByText(label).nextElementSibling?.textContent;
}

describe("PublicConcessionSubcontractingContractsSection", () => {
    describe("success", () => {
        it("shows a contract under its subcontractor with the status, term in months, country name, answer and activities", async () => {
            // Arrange
            const activities = ["Строителство", "Поддръжка"];
            const termInMonths = 18;
            const contract = buildContract({
                status: PublicConcessionSubcontractingContractStatus.Terminated,
                termInMonths,
                subcontractorCountryCode: "BGR",
                subcontractorNamedInApplication: true,
                activities,
            });

            // Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <SectionHarness contracts={[contract]} />,
            );

            // Assert
            expect(
                getByRole("heading", {
                    level: 3,
                    name: contract.subcontractorName,
                }),
            ).toBeDefined();
            expect(getByText(terminatedStatusLabel)).toBeDefined();
            expect(fieldValueText(getByText, termLabel)).toBe(
                `${termInMonths} месеца`,
            );
            expect(fieldValueText(getByText, countryLabel)).toBe(bulgariaName);
            expect(fieldValueText(getByText, namedInApplicationLabel)).toBe(
                yesLabel,
            );
            expect(fieldValueText(getByText, activitiesLabel)).toBe(
                activities.join("; "),
            );
            await expectNoAccessibilityViolations(container);
        });

        it("renders no section for a concession without contracts", () => {
            // Arrange
            const contracts: PublicConcessionSubcontractingContract[] = [];

            // Act
            const { queryByRole } = renderWithLocalization(
                <SectionHarness contracts={contracts} />,
            );

            // Assert
            expect(queryByRole("heading", { name: sectionTitle })).toBeNull();
        });
    });
});
