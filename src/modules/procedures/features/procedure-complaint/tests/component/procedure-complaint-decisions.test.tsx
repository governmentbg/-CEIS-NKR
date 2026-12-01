import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
    usePathname: () => "/concedent/org/procedures/proc/complaints/complaint",
}));
vi.mock(
    "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action",
    () => ({ addProcedureComplaintDecisionAction: vi.fn() }),
);
vi.mock(
    "../../application/get-complaint-document-download-url/get-complaint-document-download-url.action",
    () => ({ getComplaintDocumentDownloadUrlAction: vi.fn() }),
);

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import type { ProcedureComplaintDecisionView } from "../../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { AddProcedureComplaintDecisionForm } from "../../components/add-procedure-complaint-decision-form";
import { ProcedureComplaintDecisionCard } from "../../components/procedure-complaint-decision-card";
import { ProcedureComplaintTabs } from "../../components/procedure-complaint-tabs";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";

const complaintPath = "/concedent/org/procedures/proc/complaints/complaint";
const procedureComplaintId = "00000000-0000-0000-0000-000000000001";
const decisionsTabLabel = "Решения и определения";
const lockedHint =
    "Решения и определения се добавят след публикуване на жалбата.";
const addDecisionLabel = "Добавяне на решение";
const addRulingLabel = "Добавяне на определение";
const saveLabel = "Запази";
const frozenDecisionWarning =
    "След запазване решението не може да бъде променяно и става публично на страницата на процедурата.";
const frozenRulingWarning =
    "След запазване определението не може да бъде променяно и става публично на страницата на процедурата.";
const cancelLabel = "Откажи";
const unsavedChangesTitle = "Незапазени промени";

function createDecision(
    overrides: Partial<ProcedureComplaintDecisionView> = {},
): ProcedureComplaintDecisionView {
    return {
        id: "00000000-0000-0000-0000-000000000011",
        type: ProcedureComplaintDecisionType.Decision,
        reviewBody: ComplaintReviewBody.Sac,
        decisionNumber: "4567",
        decisionDate: new Date("2026-09-10T00:00:00.000Z"),
        document: {
            documentId: "00000000-0000-0000-0000-000000000021",
            documentName: "Решение ВАС.pdf",
        },
        ...overrides,
    };
}

describe("ProcedureComplaintTabs", () => {
    describe("success", () => {
        it.each([
            ProcedureComplaintStatus.Draft,
            ProcedureComplaintStatus.Filled,
        ])(
            "locks the decisions and rulings tab of a %s complaint with a hint",
            (status) => {
                // Arrange & Act
                const { getByText, queryByRole } = renderWithLocalization(
                    <ProcedureComplaintTabs
                        complaintPath={complaintPath}
                        status={status}
                    />,
                );

                // Assert
                expect(
                    queryByRole("link", { name: decisionsTabLabel }),
                ).toBeNull();
                expect(getByText(decisionsTabLabel)).toHaveAttribute(
                    "title",
                    lockedHint,
                );
            },
        );

        it("links the decisions and rulings tab of a published complaint", () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <ProcedureComplaintTabs
                    complaintPath={complaintPath}
                    status={ProcedureComplaintStatus.Published}
                />,
            );

            // Assert
            expect(
                getByRole("link", { name: decisionsTabLabel }),
            ).toHaveAttribute("href", `${complaintPath}/decisions`);
        });
    });
});

describe("ProcedureComplaintDecisionCard", () => {
    describe("success", () => {
        it("shows the frozen decision with its document", () => {
            // Arrange
            const decision = createDecision();

            // Act
            const { getByText, getByRole } = renderWithLocalization(
                <ProcedureComplaintDecisionCard
                    decision={decision}
                    procedureComplaintId={procedureComplaintId}
                />,
            );

            // Assert
            expect(
                getByRole("heading", { name: "Решение № 4567 от 10.09.2026" }),
            ).toBeInTheDocument();
            expect(
                getByText("Орган, постановил решението"),
            ).toBeInTheDocument();
            expect(
                getByText("Върховен административен съд"),
            ).toBeInTheDocument();
            expect(getByText("Решение ВАС.pdf")).toBeInTheDocument();
            expect(
                getByRole("button", { name: "Изтегли решението на органа" }),
            ).toBeEnabled();
        });

        it("shows a frozen ruling with the ruling's labels", () => {
            // Arrange
            const ruling = createDecision({
                type: ProcedureComplaintDecisionType.Ruling,
                decisionNumber: "89",
                document: {
                    documentId: "00000000-0000-0000-0000-000000000022",
                    documentName: "Определение ВАС.pdf",
                },
            });

            // Act
            const { getByText, getByRole } = renderWithLocalization(
                <ProcedureComplaintDecisionCard
                    decision={ruling}
                    procedureComplaintId={procedureComplaintId}
                />,
            );

            // Assert
            expect(
                getByRole("heading", {
                    name: "Определение № 89 от 10.09.2026",
                }),
            ).toBeInTheDocument();
            expect(
                getByText("Орган, постановил определението"),
            ).toBeInTheDocument();
            expect(getByText("Определение ВАС.pdf")).toBeInTheDocument();
            expect(
                getByRole("button", {
                    name: "Изтегли определението на органа",
                }),
            ).toBeEnabled();
        });

        it("has no accessibility violations", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <ProcedureComplaintDecisionCard
                    decision={createDecision()}
                    procedureComplaintId={procedureComplaintId}
                />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });
    });
});

describe("AddProcedureComplaintDecisionForm", () => {
    describe("success", () => {
        it("offers adding a decision and adding a ruling", () => {
            // Arrange & Act
            const { getByRole } = renderWithLocalization(
                <AddProcedureComplaintDecisionForm
                    procedureComplaintId={procedureComplaintId}
                />,
            );

            // Assert
            expect(
                getByRole("button", { name: addDecisionLabel }),
            ).toBeInTheDocument();
            expect(
                getByRole("button", { name: addRulingLabel }),
            ).toBeInTheDocument();
        });

        it("opens the inline card with the decision fields", () => {
            // Arrange
            const { getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <AddProcedureComplaintDecisionForm
                        procedureComplaintId={procedureComplaintId}
                    />,
                );

            // Act
            fireEvent.click(getByRole("button", { name: addDecisionLabel }));

            // Assert
            expect(
                getByText("Орган, постановил решението"),
            ).toBeInTheDocument();
            expect(getByText("Номер на решението")).toBeInTheDocument();
            expect(getByText("Дата на решението")).toBeInTheDocument();
            expect(getByText("Решение")).toBeInTheDocument();
            expect(queryByText("Статус на решението")).toBeNull();
        });

        it("opens the inline card with the ruling fields", () => {
            // Arrange
            const { getByRole, getByText } = renderWithLocalization(
                <AddProcedureComplaintDecisionForm
                    procedureComplaintId={procedureComplaintId}
                />,
            );

            // Act
            fireEvent.click(getByRole("button", { name: addRulingLabel }));

            // Assert
            expect(
                getByRole("heading", { name: addRulingLabel }),
            ).toBeInTheDocument();
            expect(
                getByText("Орган, постановил определението"),
            ).toBeInTheDocument();
            expect(getByText("Номер на определението")).toBeInTheDocument();
            expect(getByText("Дата на определението")).toBeInTheDocument();
            expect(getByText("Определение")).toBeInTheDocument();
        });

        it.each([
            [addDecisionLabel, frozenDecisionWarning],
            [addRulingLabel, frozenRulingWarning],
        ])(
            "warns after «%s» that the saved act is frozen and public before saving",
            async (openLabel, warning) => {
                // Arrange
                const { getByRole, findByText } = renderWithLocalization(
                    <AddProcedureComplaintDecisionForm
                        procedureComplaintId={procedureComplaintId}
                    />,
                );
                fireEvent.click(getByRole("button", { name: openLabel }));

                // Act
                fireEvent.click(getByRole("button", { name: saveLabel }));

                // Assert
                expect(await findByText(warning)).toBeInTheDocument();
            },
        );

        it("asks for confirmation instead of saving on an implicit submission", async () => {
            // Arrange
            const { getByRole, findByText } = renderWithLocalization(
                <AddProcedureComplaintDecisionForm
                    procedureComplaintId={procedureComplaintId}
                />,
            );
            fireEvent.click(getByRole("button", { name: addDecisionLabel }));
            const decisionNumberInput = getByRole("textbox", {
                name: /Номер на решението/,
            });

            // Act
            fireEvent.submit(decisionNumberInput);

            // Assert
            expect(await findByText(frozenDecisionWarning)).toBeInTheDocument();
            expect(addProcedureComplaintDecisionAction).not.toHaveBeenCalled();
        });

        it("closes the untouched card on cancel without asking", () => {
            // Arrange
            const { getByRole, queryByText } = renderWithLocalization(
                <AddProcedureComplaintDecisionForm
                    procedureComplaintId={procedureComplaintId}
                />,
            );
            fireEvent.click(getByRole("button", { name: addRulingLabel }));

            // Act
            fireEvent.click(getByRole("button", { name: cancelLabel }));

            // Assert
            expect(queryByText(unsavedChangesTitle)).toBeNull();
            expect(
                getByRole("button", { name: addDecisionLabel }),
            ).toBeInTheDocument();
            expect(
                getByRole("button", { name: addRulingLabel }),
            ).toBeInTheDocument();
        });

        it("warns about unsaved changes on cancel once a field is edited", async () => {
            // Arrange
            const { getByRole, getByDisplayValue, findByText } =
                renderWithLocalization(
                    <AddProcedureComplaintDecisionForm
                        procedureComplaintId={procedureComplaintId}
                    />,
                );
            fireEvent.click(getByRole("button", { name: addDecisionLabel }));
            fireEvent.change(
                getByRole("textbox", { name: /Номер на решението/ }),
                { target: { value: "4567" } },
            );

            // Act
            fireEvent.click(getByRole("button", { name: cancelLabel }));

            // Assert
            expect(await findByText(unsavedChangesTitle)).toBeInTheDocument();
            expect(getByDisplayValue("4567")).toBeInTheDocument();
        });

        it.each([addDecisionLabel, addRulingLabel])(
            "has no accessibility violations once opened with «%s»",
            async (openLabel) => {
                // Arrange
                const { container, getByRole } = renderWithLocalization(
                    <AddProcedureComplaintDecisionForm
                        procedureComplaintId={procedureComplaintId}
                    />,
                );

                // Act
                fireEvent.click(getByRole("button", { name: openLabel }));

                // Assert
                await expectNoAccessibilityViolations(container);
            },
        );
    });
});
