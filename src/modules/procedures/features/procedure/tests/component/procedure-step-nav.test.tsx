import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import type { ProcedureStepCompletion } from "../../application/get-procedure-step-completion/procedure-step-completion-rules";
import { ProcedureStepNav } from "../../components/procedure-step-nav/procedure-step-nav";
import { ProcedureStatus } from "../../domain/procedure-status";

// The nav reads the current path for its active state; the router only exists
// inside the app shell, so it is stubbed to the workspace root.
vi.mock("next/navigation", () => ({
    usePathname: () => "/concedent/org-1/procedures/proc-1",
}));

const basePath = "/concedent/org-1/procedures/proc-1";
const publicationLabel = "Валидиране и публикуване";
const procedureLabel = "Процедура";
const managementHeading = "Управление";
const batchLabel = "Партида";
const firstRankedDecisionId = "selection-decision-first";
const secondRankedDecisionId = "selection-decision-second";
const firstRankedLabel = "Решение за концесионер";
const secondRankedLabel = "Решение за класирания на второ място участник";
const completeIconLabel = "Попълнено";
const inProgressIconLabel = "В процес на попълване";

const bothSelectionDecisions = [
    {
        id: firstRankedDecisionId,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
    },
    {
        id: secondRankedDecisionId,
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
    },
] as const;

const decisionsNav = {
    openingDecisionPath: `${basePath}/opening-decision`,
    amendmentDecisions: [],
} as const;

const stepCompletion: ProcedureStepCompletion = {
    basicData: "inProgress",
    publicationForms: "inProgress",
    publicationFormsById: {},
    decisions: "inProgress",
    openingDecision: "inProgress",
    amendmentDecisionsById: {},
    concessionaireSelectionDecisionsById: {},
    terminationDecision: null,
    documents: "inProgress",
    complaints: null,
    publication: null,
    management: null,
    batch: null,
};

const prePublicationStatuses = [
    ProcedureStatus.Draft,
    ProcedureStatus.PendingPublication,
] as const;

const publishedStatuses = [
    ProcedureStatus.Open,
    ProcedureStatus.Suspended,
    ProcedureStatus.Completed,
    ProcedureStatus.Terminated,
] as const;

function renderNav({
    concessionaireSelectionDecisions = [],
    decisionsNavProp,
    hasBatch = false,
    isAmendment = false,
    procedureStatus,
    stepCompletionOverrides = {},
}: {
    readonly concessionaireSelectionDecisions?: readonly {
        readonly id: string;
        readonly kind: ConcessionaireSelectionDecisionKind;
    }[];
    readonly decisionsNavProp?: React.ComponentProps<
        typeof ProcedureStepNav
    >["decisionsNav"];
    readonly hasBatch?: boolean;
    readonly isAmendment?: boolean;
    readonly procedureStatus: ProcedureStatus;
    readonly stepCompletionOverrides?: Partial<ProcedureStepCompletion>;
}) {
    return renderWithLocalization(
        <ProcedureStepNav
            basePath={basePath}
            concessionaireSelectionDecisions={concessionaireSelectionDecisions}
            decisionsNav={decisionsNavProp}
            hasBatch={hasBatch}
            isAmendment={isAmendment}
            procedureStatus={procedureStatus}
            stepCompletion={{ ...stepCompletion, ...stepCompletionOverrides }}
        />,
    );
}

describe("ProcedureStepNav", () => {
    describe("success", () => {
        it.each(prePublicationStatuses)(
            "shows the publishing entry under the management heading and no procedure entry for an original in %s",
            async (procedureStatus) => {
                // Arrange / Act
                const { container, getByRole, getByText, queryByRole } =
                    renderNav({
                        procedureStatus,
                    });

                // Assert
                expect(
                    getByRole("link", { name: publicationLabel }),
                ).toHaveAttribute("href", `${basePath}/publication`);
                expect(
                    queryByRole("link", { name: procedureLabel }),
                ).toBeNull();
                expect(getByText(managementHeading)).toBeVisible();
                await expectNoAccessibilityViolations(container);
            },
        );

        it.each(publishedStatuses)(
            "shows the procedure entry and no publishing entry for an original in %s",
            async (procedureStatus) => {
                // Arrange / Act
                const { container, getByRole, getByText, queryByRole } =
                    renderNav({
                        hasBatch: true,
                        procedureStatus,
                    });

                // Assert
                expect(
                    getByRole("link", { name: procedureLabel }),
                ).toHaveAttribute("href", `${basePath}/management`);
                expect(
                    queryByRole("link", { name: publicationLabel }),
                ).toBeNull();
                expect(getByRole("link", { name: batchLabel })).toHaveAttribute(
                    "href",
                    `${basePath}/batch`,
                );
                expect(getByText(managementHeading)).toBeVisible();
                await expectNoAccessibilityViolations(container);
            },
        );

        it("shows the publishing entry and never the procedure entry for an amendment", () => {
            // Arrange / Act
            const { getByRole, queryByRole } = renderNav({
                isAmendment: true,
                procedureStatus: ProcedureStatus.Draft,
            });

            // Assert
            expect(
                getByRole("link", { name: publicationLabel }),
            ).toHaveAttribute("href", `${basePath}/publication`);
            expect(queryByRole("link", { name: procedureLabel })).toBeNull();
        });

        it("lists both selection decisions in the decisions submenu with their own completion icons", async () => {
            // Arrange
            const stepCompletionOverrides = {
                concessionaireSelectionDecisionsById: {
                    [firstRankedDecisionId]: "complete" as const,
                    [secondRankedDecisionId]: "inProgress" as const,
                },
            };

            // Act
            const { container, getByRole } = renderNav({
                concessionaireSelectionDecisions: bothSelectionDecisions,
                decisionsNavProp: decisionsNav,
                procedureStatus: ProcedureStatus.Open,
                stepCompletionOverrides,
            });

            // Assert
            const firstRankedLink = getByRole("link", {
                name: new RegExp(`${firstRankedLabel}$`),
            });
            const secondRankedLink = getByRole("link", {
                name: new RegExp(`${secondRankedLabel}$`),
            });
            expect(firstRankedLink).toHaveAttribute(
                "href",
                `${basePath}/concessionaire-selection-decision/${firstRankedDecisionId}`,
            );
            expect(secondRankedLink).toHaveAttribute(
                "href",
                `${basePath}/concessionaire-selection-decision/${secondRankedDecisionId}`,
            );
            expect(
                firstRankedLink.querySelector(
                    `[aria-label="${completeIconLabel}"]`,
                ),
            ).not.toBeNull();
            expect(
                secondRankedLink.querySelector(
                    `[aria-label="${inProgressIconLabel}"]`,
                ),
            ).not.toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("draws the management heading once when the group has both a publishing and a batch entry", () => {
            // Arrange / Act
            const { getAllByText, getByRole } = renderNav({
                hasBatch: true,
                procedureStatus: ProcedureStatus.Draft,
            });

            // Assert
            expect(getAllByText(managementHeading)).toHaveLength(1);
            expect(getByRole("link", { name: publicationLabel })).toBeVisible();
            expect(getByRole("link", { name: batchLabel })).toBeVisible();
        });
    });
});
