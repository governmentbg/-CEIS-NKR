import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { CreateConcessionExecutionInfoDialog } from "../../components/create-concession-execution-info-dialog";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    notFound: vi.fn(),
}));

vi.mock(
    "../../application/create-concession-execution-info/create-concession-execution-info.action",
    () => ({
        createConcessionExecutionInfoAction: vi.fn(),
    }),
);

const basePath = "/concedent/org-1/concessions/concession-1/execution-info";
const concessionId = "concession-1";
const openButtonLabel = "Нов формуляр";
const dialogTitle = "Нов формуляр за информация за изпълнение";
const yearLabel = "Отчетна година";

describe("CreateConcessionExecutionInfoDialog", () => {
    describe("success", () => {
        it("offers the year field defaulting to the previous calendar year once opened", async () => {
            // Arrange
            const previousYear = new Date().getFullYear() - 1;
            const { container, getByRole, getByLabelText } =
                renderWithLocalization(
                    <CreateConcessionExecutionInfoDialog
                        basePath={basePath}
                        concessionId={concessionId}
                    />,
                );

            // Act
            fireEvent.click(getByRole("button", { name: openButtonLabel }));

            // Assert
            expect(getByRole("dialog", { name: dialogTitle })).toBeVisible();
            expect(getByLabelText(new RegExp(yearLabel))).toHaveValue(
                previousYear,
            );
            await expectNoAccessibilityViolations(container);
        });

        it("keeps the dialog closed until the button is pressed", () => {
            // Arrange / Act
            const { queryByRole } = renderWithLocalization(
                <CreateConcessionExecutionInfoDialog
                    basePath={basePath}
                    concessionId={concessionId}
                />,
            );

            // Assert
            expect(queryByRole("dialog")).toBeNull();
        });
    });
});
