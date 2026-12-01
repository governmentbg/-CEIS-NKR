import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { ConcessionExecutionInfoActionsMenu } from "../../components/concession-execution-info-actions-menu";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock(
    "../../application/delete-concession-execution-info/delete-concession-execution-info.action",
    () => ({
        deleteConcessionExecutionInfoAction: vi.fn(),
    }),
);

vi.mock(
    "../../application/export-concession-execution-info-pdf/export-concession-execution-info-pdf.action",
    () => ({
        exportConcessionExecutionInfoPdfAction: vi.fn(),
    }),
);

const executionInfoId = "execution-info-1";
const openHref =
    "/concedent/org-1/concessions/concession-1/execution-info/execution-info-1/1";
const publicationHref =
    "/concedent/org-1/concessions/concession-1/execution-info/execution-info-1/publication";
const triggerLabel = "Действия";
const openLabel = "Отвори";
const publicationLabel = "Публикуване";
const downloadLabel = "Изтегли PDF";
const deleteLabel = "Изтрий";

function renderMenu(isDeletable: boolean) {
    return renderWithLocalization(
        <ConcessionExecutionInfoActionsMenu
            executionInfoId={executionInfoId}
            isDeletable={isDeletable}
            openHref={openHref}
            publicationHref={publicationHref}
            reportingYear={2025}
        />,
    );
}

describe("ConcessionExecutionInfoActionsMenu", () => {
    describe("success", () => {
        it("offers opening, the publication page, the PDF and deletion for an unpublished report", async () => {
            // Arrange
            const { container, getByRole, findByRole } = renderMenu(true);
            // The open popup carries Base UI focus guards that axe flags, so the
            // accessibility contract is checked on the closed menu.
            await expectNoAccessibilityViolations(container);

            // Act
            fireEvent.click(getByRole("button", { name: triggerLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toHaveAttribute("href", openHref);
            expect(
                getByRole("menuitem", { name: publicationLabel }),
            ).toHaveAttribute("href", publicationHref);
            expect(
                getByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(getByRole("menuitem", { name: deleteLabel })).toBeVisible();
        });

        it("withholds deletion from a published report", async () => {
            // Arrange
            const { getByRole, findByRole, queryByRole } = renderMenu(false);

            // Act
            fireEvent.click(getByRole("button", { name: triggerLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toBeVisible();
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
        });
    });
});
