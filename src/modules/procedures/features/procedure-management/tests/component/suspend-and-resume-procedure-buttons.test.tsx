import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    refreshMock,
    resumeProcedureFromSuspensionActionMock,
    suspendProcedureActionMock,
    toastSuccessMock,
} = vi.hoisted(() => ({
    refreshMock: vi.fn(),
    resumeProcedureFromSuspensionActionMock: vi.fn(),
    suspendProcedureActionMock: vi.fn(),
    toastSuccessMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("sonner", () => ({
    toast: { success: toastSuccessMock, error: vi.fn() },
}));

vi.mock(
    "../../../procedure/application/suspend-procedure/suspend-procedure.action",
    () => ({ suspendProcedureAction: suspendProcedureActionMock }),
);

vi.mock(
    "../../../procedure/application/resume-procedure-from-suspension/resume-procedure-from-suspension.action",
    () => ({
        resumeProcedureFromSuspensionAction:
            resumeProcedureFromSuspensionActionMock,
    }),
);

import { success } from "@/building-blocks/domain/result";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { ResumeProcedureButton } from "../../components/resume-procedure-button";
import { SuspendProcedureButton } from "../../components/suspend-procedure-button";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const suspendLabel = "Спиране на процедурата";
const resumeLabel = "Възобновяване на процедурата";
const suspendDialog =
    "Процедурата ще влезе в статус „Спряна“. Приемането на заявления и оферти следва да бъде преустановено.";
const resumeDialogByAmendment = {
    none: "Процедурата ще се върне в статус „Открита“. Автоматично ще бъде създадена поправка, тъй като срокът за подаване на заявления и оферти следва да бъде удължен.",
    draft: "Процедурата ще се върне в статус „Открита“. Вече има поправка в процес на подготовка — удължете в нея срока за подаване на заявления и оферти.",
    pendingPublication:
        "Процедурата ще се върне в статус „Открита“. Има поправка, която се публикува в момента. След публикуването ѝ създайте нова поправка, с която да удължите срока за подаване на заявления и оферти.",
} as const;
const reusedToast =
    "Процедурата е възобновена. Удължете срока за подаване на заявления и оферти в подготвяната поправка.";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("SuspendProcedureButton", () => {
    describe("success", () => {
        it("asks for confirmation, suspends the procedure and refreshes the page", async () => {
            // Arrange
            suspendProcedureActionMock.mockResolvedValue(success());
            const { getByRole, findByText, findAllByRole } =
                renderWithLocalization(
                    <SuspendProcedureButton procedureId={procedureId} />,
                );
            fireEvent.click(getByRole("button", { name: suspendLabel }));
            expect(await findByText(suspendDialog)).toBeInTheDocument();
            const confirmButton = (
                await findAllByRole("button", {
                    name: suspendLabel,
                })
            ).at(-1);

            // Act
            fireEvent.click(confirmButton as HTMLElement);

            // Assert
            await waitFor(() => expect(refreshMock).toHaveBeenCalled());
            expect(suspendProcedureActionMock).toHaveBeenCalledWith({
                procedureId,
            });
            expect(toastSuccessMock).toHaveBeenCalledWith(
                "Процедурата е спряна.",
            );
        });

        it("has no accessibility violations", async () => {
            // Arrange & Act
            const { container } = renderWithLocalization(
                <SuspendProcedureButton procedureId={procedureId} />,
            );

            // Assert
            await expectNoAccessibilityViolations(container);
        });
    });
});

describe("ResumeProcedureButton", () => {
    describe("success", () => {
        it.each(
            Object.entries(resumeDialogByAmendment) as [
                keyof typeof resumeDialogByAmendment,
                string,
            ][],
        )(
            "warns about the amendment in the dialog when it is %s",
            async (amendmentKind, dialogText) => {
                // Arrange
                const { getByRole, findByText } = renderWithLocalization(
                    <ResumeProcedureButton
                        amendmentKind={amendmentKind}
                        procedureId={procedureId}
                    />,
                );

                // Act
                fireEvent.click(getByRole("button", { name: resumeLabel }));

                // Assert
                expect(await findByText(dialogText)).toBeInTheDocument();
            },
        );

        it("toasts the outcome the server returns rather than the one the dialog predicted", async () => {
            // Arrange
            resumeProcedureFromSuspensionActionMock.mockResolvedValue(
                success({ outcome: "reused", amendmentId: procedureId }),
            );
            const { getByRole, findAllByRole } = renderWithLocalization(
                <ResumeProcedureButton
                    amendmentKind="none"
                    procedureId={procedureId}
                />,
            );
            fireEvent.click(getByRole("button", { name: resumeLabel }));
            const confirmButton = (
                await findAllByRole("button", {
                    name: resumeLabel,
                })
            ).at(-1);

            // Act
            fireEvent.click(confirmButton as HTMLElement);

            // Assert
            await waitFor(() =>
                expect(toastSuccessMock).toHaveBeenCalledWith(reusedToast),
            );
            expect(refreshMock).toHaveBeenCalled();
        });
    });
});
