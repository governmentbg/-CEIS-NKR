import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { PublicProceduresExportMenu } from "../../components/public-procedures-export-menu";

const excelHref = "/procedures/export?format=xlsx&concedent=Sofia";
const csvHref = "/procedures/export?format=csv&concedent=Sofia";

describe("PublicProceduresExportMenu", () => {
    describe("success", () => {
        it("has no violations in its closed state", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <PublicProceduresExportMenu
                    excelHref={excelHref}
                    csvHref={csvHref}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });

        it("opens to an Excel and a CSV link pointing at the given hrefs", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <PublicProceduresExportMenu
                    excelHref={excelHref}
                    csvHref={csvHref}
                />,
            );

            // Act
            await user.click(getByRole("button"));
            const excelLink = await findByRole("menuitem", { name: "Excel" });
            const csvLink = getByRole("menuitem", { name: "CSV" });

            // Assert
            expect(excelLink).toHaveAttribute("href", excelHref);
            expect(csvLink).toHaveAttribute("href", csvHref);
        });
    });
});
