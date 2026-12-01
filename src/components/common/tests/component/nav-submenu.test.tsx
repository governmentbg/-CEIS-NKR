import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { NavSubmenu } from "../../nav-submenu";

// The submenu reads the current path to open itself and mark its page; the
// router only exists inside the app shell, so each test points the stub at the
// page it opens.
const pathname = vi.hoisted(() => ({ current: "" }));

vi.mock("next/navigation", () => ({
    usePathname: () => pathname.current,
}));

const activePathPrefix =
    "/concedent/org-1/concessions/concession-1/execution-info/report-1/";
const title = "Формуляр за 2025";
const items = [
    { href: `${activePathPrefix}parties`, label: "Концедент и концесионер" },
    {
        href: `${activePathPrefix}closing`,
        label: "Прекратяване и друга информация",
    },
];

function renderSubmenu() {
    return renderWithLocalization(
        <NavSubmenu
            activePathPrefix={activePathPrefix}
            completion={null}
            items={items}
            title={title}
        />,
    );
}

describe("NavSubmenu", () => {
    describe("success", () => {
        it("opens on one of its own pages and marks that page current", async () => {
            // Arrange
            pathname.current = items[1].href;

            // Act
            const { container, getByRole } = renderSubmenu();

            // Assert
            expect(getByRole("button", { name: title })).toHaveAttribute(
                "aria-expanded",
                "true",
            );
            expect(getByRole("link", { name: items[0].label })).toHaveAttribute(
                "href",
                items[0].href,
            );
            expect(
                getByRole("link", { name: items[0].label }),
            ).not.toHaveAttribute("aria-current");
            expect(getByRole("link", { name: items[1].label })).toHaveAttribute(
                "aria-current",
                "page",
            );
            await expectNoAccessibilityViolations(container);
        });

        it("stays closed on a page outside its own", () => {
            // Arrange
            pathname.current =
                "/concedent/org-1/concessions/concession-1/documents";

            // Act
            const { getByRole, queryByRole } = renderSubmenu();

            // Assert
            expect(getByRole("button", { name: title })).toHaveAttribute(
                "aria-expanded",
                "false",
            );
            expect(queryByRole("link", { name: items[0].label })).toBeNull();
        });
    });
});
