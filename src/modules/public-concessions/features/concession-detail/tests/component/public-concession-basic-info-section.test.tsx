import { describe, expect, it } from "vitest";

import { formatAmount } from "@/building-blocks/application/format";
import {
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import {
    PublicConcessionLaw,
    PublicConcessionStatus,
} from "../../../concession-register";
import { PublicConcessionSubjectType } from "../../../concession-register/domain/public-concession-register-query";
import { PublicConcessionBasicInfoSection } from "../../components/public-concession-basic-info-section";
import type { PublicConcessionDetail } from "../../infrastructure/models/public-concession-detail-read-models";

const contractValueLabel = "Стойност на договора (EUR)";
const lawLabel = "Закон";
const subjectLabel = "Предмет на концесията";
const hiddenSpecialLawLabels = [
    "Концесионер",
    "Местонахождение",
    contractValueLabel,
    "Дата на сключване на договора",
    "Начална дата на договора",
    "Срок на концесията",
    "Кратко описание на предмета",
    "Кратко описание на обекта",
    "Концесионна територия",
];

function buildDetail(
    overrides: Partial<PublicConcessionDetail> = {},
): PublicConcessionDetail {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        publicationNumber: "К-00001-10.05.2024",
        concessionName: "Концесия за морски плаж",
        status: PublicConcessionStatus.Terminated,
        law: PublicConcessionLaw.Zk,
        isAnnex4Exception: false,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: PublicConcessionSubjectType.Services,
        subjectShortDescription: null,
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: [],
        concessionaireName: null,
        isJointConcession: false,
        concedentName: "Кмет на община Тестова",
        concedentType: null,
        jointConcedentNames: [],
        contractValueEur: null,
        contractValueBgn: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        terminatedOn: null,
        openedAt: new Date("2024-05-10T09:00:00.000Z"),
        procedure: null,
        publications: [],
        ...overrides,
    };
}

function SectionHarness({
    detail,
}: {
    readonly detail: PublicConcessionDetail;
}) {
    const t = useTranslator();
    const locale = useLocale();

    return (
        <PublicConcessionBasicInfoSection
            detail={detail}
            locale={locale}
            t={t}
        />
    );
}

function contractValueText(getByText: (text: string) => HTMLElement) {
    return getByText(contractValueLabel).nextElementSibling?.textContent;
}

describe("PublicConcessionBasicInfoSection", () => {
    describe("success", () => {
        it("shows the contract value of a concession carrying a BGN original with that original in brackets", async () => {
            // Arrange
            const contractValueEur = 127822.97;
            const contractValueBgn = 250000;
            const detail = buildDetail({ contractValueEur, contractValueBgn });

            // Act
            const { container, getByText } = renderWithLocalization(
                <SectionHarness detail={detail} />,
            );

            // Assert
            expect(contractValueText(getByText)).toBe(
                `${formatAmount(contractValueEur, defaultCulture)} (${formatAmount(contractValueBgn, defaultCulture)} лв.)`,
            );
            await expectNoAccessibilityViolations(container);
        });

        it("shows only the euro contract value of a concession with no BGN original", () => {
            // Arrange
            const contractValueEur = 127822.97;
            const detail = buildDetail({ contractValueEur });

            // Act
            const { getByText } = renderWithLocalization(
                <SectionHarness detail={detail} />,
            );

            // Assert
            expect(contractValueText(getByText)).toBe(
                formatAmount(contractValueEur, defaultCulture),
            );
        });

        it("shows only the name, law and subject fields of a special-law concession, whatever its hidden fields hold", async () => {
            // Arrange
            const detail = buildDetail({
                law: PublicConcessionLaw.Zuchk,
                isAboveEuropeanThreshold: null,
                concessionSubjectType: PublicConcessionSubjectType.SeaBeach,
                subjectShortDescription: "Остаряло описание на предмета",
                objectShortDescription: "Остаряло описание на обекта",
                concessionTerritory: "Остаряла територия",
                placesOfPerformance: [
                    { settlement: "00151", municipality: "BGS04" },
                ],
                concessionaireName: "Остарял концесионер ЕООД",
                contractValueEur: 127822.97,
                contractSignedOn: new Date("2024-05-01T00:00:00.000Z"),
                contractStartsOn: new Date("2024-06-01T00:00:00.000Z"),
                contractDurationMonths: 60,
            });

            // Act
            const { container, getByText, queryByText } =
                renderWithLocalization(<SectionHarness detail={detail} />);

            // Assert
            expect(getByText(lawLabel)).toBeDefined();
            expect(getByText(subjectLabel)).toBeDefined();
            for (const label of hiddenSpecialLawLabels) {
                expect(queryByText(label)).toBeNull();
            }
            expect(queryByText(detail.concessionaireName ?? "")).toBeNull();
            await expectNoAccessibilityViolations(container);
        });
    });
});
