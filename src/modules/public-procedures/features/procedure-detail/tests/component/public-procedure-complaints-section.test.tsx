import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useTranslator } from "@/building-blocks/application/localization-client";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { PublicProcedureComplaintsSection } from "../../components/public-procedure-complaints-section";
import {
    PublicComplaintDecisionType,
    PublicComplaintReviewBody,
} from "../../domain/public-procedure-detail-query";
import type { PublicProcedureComplaint } from "../../infrastructure/models/public-procedure-detail-read-models";

const sectionTitle = "Жалби";
const downloadLabel = "Свали";

const decidedComplaint: PublicProcedureComplaint = {
    id: "00000000-0000-0000-0000-000000000001",
    documentName: "Жалба 778.pdf",
    decisions: [
        {
            id: "00000000-0000-0000-0000-000000000011",
            type: PublicComplaintDecisionType.Decision,
            decisionNumber: "123",
            decisionDate: new Date("2026-09-10T00:00:00.000Z"),
            reviewBody: PublicComplaintReviewBody.Cpc,
            documentName: "Решение КЗК.pdf",
        },
        {
            id: "00000000-0000-0000-0000-000000000012",
            type: PublicComplaintDecisionType.Ruling,
            decisionNumber: "456",
            decisionDate: new Date("2026-10-01T00:00:00.000Z"),
            reviewBody: PublicComplaintReviewBody.Sac,
            documentName: "Определение ВАС.pdf",
        },
    ],
};

const undecidedComplaint: PublicProcedureComplaint = {
    id: "00000000-0000-0000-0000-000000000002",
    documentName: "Жалба 779.pdf",
    decisions: [],
};

const complaints = [decidedComplaint, undecidedComplaint];

// The section is a server component that receives its translator, so the test
// hands it the one the client provider builds from the shipped catalogue.
function SectionHarness() {
    const t = useTranslator();

    return <PublicProcedureComplaintsSection complaints={complaints} t={t} />;
}

function downloadHrefs(element: HTMLElement): (string | null)[] {
    return within(element)
        .getAllByRole("button", { name: downloadLabel })
        .map((link) => link.getAttribute("href"));
}

describe("PublicProcedureComplaintsSection", () => {
    describe("success", () => {
        it("groups each complaint's decisions and rulings under its own download links", () => {
            // Arrange & Act
            const { getByRole, getByText } = renderWithLocalization(
                <SectionHarness />,
            );

            // Assert
            expect(
                getByRole("heading", { name: sectionTitle }),
            ).toBeInTheDocument();
            const decidedItem = getByText(
                decidedComplaint.documentName,
            ).closest("li");
            const undecidedItem = getByText(
                undecidedComplaint.documentName,
            ).closest("li");
            expect(downloadHrefs(decidedItem as HTMLElement)).toEqual([
                `/procedures/complaints/${decidedComplaint.id}`,
                "/procedures/complaint-decisions/00000000-0000-0000-0000-000000000011",
                "/procedures/complaint-decisions/00000000-0000-0000-0000-000000000012",
            ]);
            expect(downloadHrefs(undecidedItem as HTMLElement)).toEqual([
                `/procedures/complaints/${undecidedComplaint.id}`,
            ]);
        });

        it("shows each decision's and ruling's number, date, body and file name", () => {
            // Arrange & Act
            const { getByText } = renderWithLocalization(<SectionHarness />);

            // Assert
            expect(
                getByText("Решение № 123 от 10.09.2026"),
            ).toBeInTheDocument();
            expect(
                getByText("Комисия за защита на конкуренцията"),
            ).toBeInTheDocument();
            expect(getByText("Решение КЗК.pdf")).toBeInTheDocument();
            expect(
                getByText("Определение № 456 от 01.10.2026"),
            ).toBeInTheDocument();
            expect(
                getByText("Върховен административен съд"),
            ).toBeInTheDocument();
            expect(getByText("Определение ВАС.pdf")).toBeInTheDocument();
        });

        it("has no accessibility violations", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(<SectionHarness />);

            // Assert
            await expectNoAccessibilityViolations(container);
        });
    });
});
