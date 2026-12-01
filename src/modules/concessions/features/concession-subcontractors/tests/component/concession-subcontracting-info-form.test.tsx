import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { success } from "@/building-blocks/domain/result";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { getConcessionSubcontractingListUsageAction } from "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage.action";
import { updateConcessionSubcontractingInfoAction } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";
import { ConcessionSubcontractingInfoForm } from "../../components/concession-subcontracting-info-form";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock(
    "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage.action",
    () => ({ getConcessionSubcontractingListUsageAction: vi.fn() }),
);
vi.mock(
    "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action",
    () => ({ updateConcessionSubcontractingInfoAction: vi.fn() }),
);

const dialogTitle = "Премахване на записи";
const cancelLabel = "Отказ";
const confirmLabel = "Запази въпреки това";
const saveLabel = "Запази";
const removeActivityLabel = "Премахване на дейността";
const sharePercentageLabel =
    "Дял от концесията, който ще се изпълнява от подизпълнители (%)";
const invalidNumberMessage = "Въведете валидно число.";
const concessionId = "00000000-0000-0000-0000-000000000002";

const activity = {
    id: "00000000-0000-0000-0000-000000000001",
    value: "Строителство",
};
const usage = [
    { contractId: "1", contractNumber: "СП-1/2026" },
    { contractId: "2", contractNumber: "СП-2/2026" },
];

function renderForm(subcontractedSharePercentage: number | null = null) {
    return renderWithLocalization(
        <ConcessionSubcontractingInfoForm
            activities={[activity]}
            applicationSpecifiesNamedSubcontractors={null}
            concessionId={concessionId}
            conditionsOnSubcontracting={null}
            participantDeclaredSubcontractorsInApplication={null}
            subcontractedSharePercentage={subcontractedSharePercentage}
        />,
    );
}

async function removeActivityAndSave() {
    const user = userEvent.setup();
    const rendered = renderForm();
    await user.click(
        rendered.getByRole("button", { name: removeActivityLabel }),
    );
    await user.click(rendered.getByRole("button", { name: saveLabel }));
    const dialog = await rendered.findByRole("dialog", { name: dialogTitle });
    return { user, dialog, ...rendered };
}

describe("ConcessionSubcontractingInfoForm", () => {
    beforeEach(() => {
        vi.mocked(getConcessionSubcontractingListUsageAction).mockReset();
        vi.mocked(updateConcessionSubcontractingInfoAction).mockReset();
        vi.mocked(getConcessionSubcontractingListUsageAction).mockResolvedValue(
            success(usage),
        );
        vi.mocked(updateConcessionSubcontractingInfoAction).mockResolvedValue(
            success({ activities: [] }),
        );
    });

    describe("success", () => {
        it("lists every affected contract number when a used activity is removed", async () => {
            // Arrange / Act
            const { container, dialog, getByText } =
                await removeActivityAndSave();

            // Assert
            expect(dialog).toBeVisible();
            expect(getByText(usage[0].contractNumber)).toBeVisible();
            expect(getByText(usage[1].contractNumber)).toBeVisible();
            expect(
                updateConcessionSubcontractingInfoAction,
            ).not.toHaveBeenCalled();
            await expectNoAccessibilityViolations(container);
        });

        it("saves when the destructive button is clicked", async () => {
            // Arrange
            const { user, getByRole } = await removeActivityAndSave();

            // Act
            await user.click(getByRole("button", { name: confirmLabel }));

            // Assert
            await waitFor(() =>
                expect(
                    updateConcessionSubcontractingInfoAction,
                ).toHaveBeenCalledTimes(1),
            );
        });

        it("closes the warning without saving when the cancel button is clicked", async () => {
            // Arrange
            const { user, getByRole, queryByRole } =
                await removeActivityAndSave();

            // Act
            await user.click(getByRole("button", { name: cancelLabel }));

            // Assert
            await waitFor(() =>
                expect(
                    queryByRole("dialog", { name: dialogTitle }),
                ).not.toBeInTheDocument(),
            );
            expect(
                updateConcessionSubcontractingInfoAction,
            ).not.toHaveBeenCalled();
        });

        it("sends the typed share percentage as a number", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByLabelText } = renderForm();
            const typedPercentage = "33,5";
            const subcontractedSharePercentage = 33.5;

            // Act
            await user.type(
                getByLabelText(sharePercentageLabel),
                typedPercentage,
            );
            await user.click(getByRole("button", { name: saveLabel }));

            // Assert
            await waitFor(() =>
                expect(
                    updateConcessionSubcontractingInfoAction,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        concessionId,
                        subcontractedSharePercentage,
                    }),
                ),
            );
        });

        it("sends null when an existing share percentage is cleared", async () => {
            // Arrange
            const user = userEvent.setup();
            const existingPercentage = 25;
            const { getByRole, getByLabelText } =
                renderForm(existingPercentage);

            // Act
            await user.clear(getByLabelText(sharePercentageLabel));
            await user.click(getByRole("button", { name: saveLabel }));

            // Assert
            await waitFor(() =>
                expect(
                    updateConcessionSubcontractingInfoAction,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        subcontractedSharePercentage: null,
                    }),
                ),
            );
        });
    });

    describe("failure", () => {
        it("keeps an existing share percentage when unparsable text is pasted over it", async () => {
            // Arrange
            const user = userEvent.setup();
            const existingPercentage = 25;
            const unparsableText = "1,2,3";
            const { findByText, getByLabelText, getByRole } =
                renderForm(existingPercentage);
            const input = getByLabelText(sharePercentageLabel);
            await user.clear(input);
            await user.click(input);

            // Act
            await user.paste(unparsableText);
            await user.click(getByRole("button", { name: saveLabel }));

            // Assert
            expect(await findByText(invalidNumberMessage)).toBeVisible();
            expect(input).toHaveAttribute("aria-invalid", "true");
            expect(
                updateConcessionSubcontractingInfoAction,
            ).not.toHaveBeenCalled();
        });
    });
});
