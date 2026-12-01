import { describe, expect, it, vi } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import type { ConcessionStepCompletion } from "../../application/get-concession-step-completion/concession-step-completion-rules";
import { ConcessionStepNav } from "../../components/concession-step-nav/concession-step-nav";
import { ConcessionStatus } from "../../domain/concession-status";

// The nav reads the current path for its active state; the router only exists
// inside the app shell, so it is stubbed to the workspace root.
vi.mock("next/navigation", () => ({
    usePathname: () => "/concedent/org-1/concessions/concession-1",
}));

const basePath = "/concedent/org-1/concessions/concession-1";
const publicationLabel = "Валидиране и публикуване";
const concessionLabel = "Концесия";
const subcontractorsLabel = "Подизпълнители";
const managementHeading = "Управление";
const executionInfoLabel = "Информация за изпълнение";

const stepCompletion: ConcessionStepCompletion = {
    basicData: "inProgress",
    documents: "inProgress",
    publicationForms: "inProgress",
    publicationFormsById: {},
    publication: null,
};

const prePublicationStatuses = [
    ConcessionStatus.Draft,
    ConcessionStatus.PendingPublication,
] as const;

const publishedStatuses = [
    ConcessionStatus.Open,
    ConcessionStatus.Terminated,
] as const;

const allStatuses = [...prePublicationStatuses, ...publishedStatuses] as const;

function renderNav({
    executionInfoSubmenu,
    isAmendment = false,
    showExecutionInfo = false,
    status,
}: {
    readonly executionInfoSubmenu?: React.ReactNode;
    readonly isAmendment?: boolean;
    readonly showExecutionInfo?: boolean;
    readonly status: ConcessionStatus;
}) {
    return renderWithLocalization(
        <ConcessionStepNav
            basePath={basePath}
            executionInfoSubmenu={executionInfoSubmenu}
            isAmendment={isAmendment}
            law={ConcessionLaw.Zuchk}
            origin={ConcessionOrigin.SpecialLaw}
            showExecutionInfo={showExecutionInfo}
            status={status}
            stepCompletion={stepCompletion}
        />,
    );
}

describe("ConcessionStepNav", () => {
    describe("success", () => {
        it.each(prePublicationStatuses)(
            "shows the publishing entry under the management heading and no concession entry for an original in %s",
            async (status) => {
                // Arrange / Act
                const { container, getByRole, getByText, queryByRole } =
                    renderNav({
                        status,
                    });

                // Assert
                expect(
                    getByRole("link", { name: publicationLabel }),
                ).toHaveAttribute("href", `${basePath}/publication`);
                expect(
                    queryByRole("link", { name: concessionLabel }),
                ).toBeNull();
                expect(getByText(managementHeading)).toBeVisible();
                await expectNoAccessibilityViolations(container);
            },
        );

        it.each(publishedStatuses)(
            "shows the concession entry without a completion icon and no publishing entry for an original in %s",
            async (status) => {
                // Arrange / Act
                const { container, getByRole, getByText, queryByRole } =
                    renderNav({
                        status,
                    });

                // Assert
                const concessionLink = getByRole("link", {
                    name: concessionLabel,
                });
                expect(concessionLink).toHaveAttribute(
                    "href",
                    `${basePath}/management`,
                );
                expect(concessionLink.querySelector("[role='img']")).toBeNull();
                expect(
                    queryByRole("link", { name: publicationLabel }),
                ).toBeNull();
                expect(getByText(managementHeading)).toBeVisible();
                await expectNoAccessibilityViolations(container);
            },
        );

        it("shows the execution information entry under the management heading without a completion icon when asked to", async () => {
            // Arrange / Act
            const { container, getByRole } = renderNav({
                showExecutionInfo: true,
                status: ConcessionStatus.Open,
            });

            // Assert
            const executionInfoLink = getByRole("link", {
                name: new RegExp(executionInfoLabel),
            });
            expect(executionInfoLink).toHaveAttribute(
                "href",
                `${basePath}/execution-info`,
            );
            expect(executionInfoLink.querySelector("[role='img']")).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("hides the execution information entry by default", () => {
            // Arrange / Act
            const { queryByRole } = renderNav({
                status: ConcessionStatus.Open,
            });

            // Assert
            expect(
                queryByRole("link", { name: new RegExp(executionInfoLabel) }),
            ).toBeNull();
        });

        it("draws the supplied execution information submenu after its entry", () => {
            // Arrange
            const submenuTitle = "Формуляр за 2025";

            // Act
            const { getByRole, getByText } = renderNav({
                executionInfoSubmenu: <span>{submenuTitle}</span>,
                showExecutionInfo: true,
                status: ConcessionStatus.Open,
            });

            // Assert
            const entry = getByRole("link", {
                name: new RegExp(executionInfoLabel),
            });
            const submenu = getByText(submenuTitle);
            expect(submenu).toBeVisible();
            expect(
                entry.compareDocumentPosition(submenu) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        });

        it("shows the publishing entry and never the concession entry for an amendment", () => {
            // Arrange / Act
            const { getByRole, queryByRole } = renderNav({
                isAmendment: true,
                status: ConcessionStatus.Draft,
            });

            // Assert
            expect(
                getByRole("link", { name: publicationLabel }),
            ).toHaveAttribute("href", `${basePath}/publication`);
            expect(queryByRole("link", { name: concessionLabel })).toBeNull();
        });

        it.each(allStatuses)(
            "shows the subcontractors entry without a completion icon for an original in %s",
            (status) => {
                // Arrange / Act
                const { getByRole } = renderNav({ status });

                // Assert
                const subcontractorsLink = getByRole("link", {
                    name: subcontractorsLabel,
                });
                expect(subcontractorsLink).toHaveAttribute(
                    "href",
                    `${basePath}/subcontractors`,
                );
                expect(
                    subcontractorsLink.querySelector("[role='img']"),
                ).toBeNull();
            },
        );

        it("never shows the subcontractors entry for an amendment", () => {
            // Arrange / Act
            const { queryByRole } = renderNav({
                isAmendment: true,
                status: ConcessionStatus.Open,
            });

            // Assert
            expect(
                queryByRole("link", { name: subcontractorsLabel }),
            ).toBeNull();
        });
    });
});
