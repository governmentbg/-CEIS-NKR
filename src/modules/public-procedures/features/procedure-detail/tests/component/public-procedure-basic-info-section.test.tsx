import { describe, expect, it } from "vitest";

import { formatAmount } from "@/building-blocks/application/format";
import {
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { PublicProcedureStatus } from "../../../procedure-register";
import { PublicProcedureBasicInfoSection } from "../../components/public-procedure-basic-info-section";
import type { PublicProcedureDetail } from "../../infrastructure/models/public-procedure-detail-read-models";

const estimatedValueLabel = "Прогнозна стойност (EUR)";

function buildDetail(
    overrides: Partial<PublicProcedureDetail> = {},
): PublicProcedureDetail {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        publicationNumber: null,
        batchStatus: null,
        batchClosedOn: null,
        batchClosingDocument: null,
        batchProcedures: [],
        concessionName: "Концесия за морски плаж",
        isAboveEuropeanThreshold: false,
        status: PublicProcedureStatus.Completed,
        procedureType: null,
        concessionSubjectType: null,
        subjectShortDescription: null,
        estimatedValueEur: null,
        estimatedValueBgn: null,
        maxDurationMonths: null,
        submissionDeadline: null,
        isJointConcession: false,
        concedentName: "Кмет на община Тестова",
        concedentType: null,
        jointConcedentNames: [],
        noticePublishedAt: new Date("2024-05-10T09:00:00.000Z"),
        concession: null,
        signedDecisions: [],
        publications: [],
        ...overrides,
    };
}

function SectionHarness({
    detail,
}: {
    readonly detail: PublicProcedureDetail;
}) {
    const t = useTranslator();
    const locale = useLocale();

    return (
        <PublicProcedureBasicInfoSection
            detail={detail}
            locale={locale}
            t={t}
        />
    );
}

function estimatedValueText(getByText: (text: string) => HTMLElement) {
    return getByText(estimatedValueLabel).nextElementSibling?.textContent;
}

describe("PublicProcedureBasicInfoSection", () => {
    describe("success", () => {
        it("shows the estimated value of a procedure carrying a BGN original with that original in brackets", async () => {
            // Arrange
            const estimatedValueEur = 127822.97;
            const estimatedValueBgn = 250000;
            const detail = buildDetail({
                estimatedValueEur,
                estimatedValueBgn,
            });

            // Act
            const { container, getByText } = renderWithLocalization(
                <SectionHarness detail={detail} />,
            );

            // Assert
            expect(estimatedValueText(getByText)).toBe(
                `${formatAmount(estimatedValueEur, defaultCulture)} (${formatAmount(estimatedValueBgn, defaultCulture)} лв.)`,
            );
            await expectNoAccessibilityViolations(container);
        });

        it("shows only the euro estimated value of a procedure with no BGN original", () => {
            // Arrange
            const estimatedValueEur = 127822.97;
            const detail = buildDetail({ estimatedValueEur });

            // Act
            const { getByText } = renderWithLocalization(
                <SectionHarness detail={detail} />,
            );

            // Assert
            expect(estimatedValueText(getByText)).toBe(
                formatAmount(estimatedValueEur, defaultCulture),
            );
        });
    });
});
