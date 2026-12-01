import { describe, expect, it } from "vitest";

import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { PublicationCard } from "@/components/publication-forms/publication-card";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const title = "Обявление за възложена концесия";
const statusLabel = "Публикувано";
const href =
    "/concedent/org-1/concessions/concession-1/publication-form/publication-1/section-1";
const publishedAtDetail = "Публикувано на 11.09.2026";
const gazetteDetail = "Обнародвано в Държавен вестник, бр. 62 от 28.07.2026";
const actionsLabel = "Действия";
const unknownFormMessage = "Непознат формуляр за публикуване.";
const stretchedLinkClassName = "after:inset-0";

describe("PublicationCard", () => {
    describe("success", () => {
        it("stretches the title link over the card and keeps the actions slot outside it", async () => {
            // Arrange / Act
            const { container, getByRole } = renderWithLocalization(
                <PublicationCard
                    actions={<button type="button">{actionsLabel}</button>}
                    details={[]}
                    href={href}
                    status={PublicationFormStatus.Published}
                    statusLabel={statusLabel}
                    title={title}
                />,
            );

            // Assert
            const link = getByRole("link", { name: title });
            const actions = getByRole("button", { name: actionsLabel });
            expect(link).toHaveAttribute("href", href);
            expect(link).toHaveClass(stretchedLinkClassName);
            expect(link.contains(actions)).toBe(false);
            expect(
                getByRole("heading", { level: 2, name: title }),
            ).toBeVisible();
            expect(container.querySelector("h2")).toContainElement(link);
            await expectNoAccessibilityViolations(container);
        });

        it("joins the details with separators hidden from assistive technology", () => {
            // Arrange / Act
            const { container, getByText } = renderWithLocalization(
                <PublicationCard
                    details={[publishedAtDetail, gazetteDetail]}
                    href={href}
                    status={PublicationFormStatus.Published}
                    statusLabel={statusLabel}
                    title={title}
                />,
            );

            // Assert
            expect(getByText(publishedAtDetail)).toBeVisible();
            expect(getByText(gazetteDetail)).toBeVisible();
            expect(getByText(statusLabel)).toBeVisible();
            expect(
                container.querySelectorAll("[aria-hidden='true']"),
            ).toHaveLength(1);
        });

        it("renders a title without a link when the form has no section to open", () => {
            // Arrange / Act
            const { getByRole, queryByRole } = renderWithLocalization(
                <PublicationCard
                    details={[]}
                    href={null}
                    status={PublicationFormStatus.Draft}
                    statusLabel={statusLabel}
                    title={title}
                />,
            );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: title }),
            ).toBeVisible();
            expect(queryByRole("link")).toBeNull();
        });

        it("renders an unknown form without a link, a badge or actions", async () => {
            // Arrange / Act
            const { container, getByText, queryByRole, queryByText } =
                renderWithLocalization(
                    <PublicationCard
                        actions={<button type="button">{actionsLabel}</button>}
                        details={[publishedAtDetail]}
                        href={href}
                        status={null}
                        statusLabel={null}
                        title={title}
                    />,
                );

            // Assert
            expect(getByText(unknownFormMessage)).toBeVisible();
            expect(queryByRole("link")).toBeNull();
            expect(queryByRole("button")).toBeNull();
            expect(queryByText(publishedAtDetail)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });
    });
});
