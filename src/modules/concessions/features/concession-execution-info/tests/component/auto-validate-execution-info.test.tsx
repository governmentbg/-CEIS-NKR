import { waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const { refreshMock, validateMock } = vi.hoisted(() => ({
    refreshMock: vi.fn(),
    validateMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: refreshMock }),
}));

vi.mock(
    "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action",
    () => ({
        validateConcessionExecutionInfoDraftAction: validateMock,
    }),
);

const { AutoValidateExecutionInfo } = await import(
    "../../components/auto-validate-execution-info"
);

const executionInfoId = "execution-info-1";
const sections = [
    {
        sectionId: "1",
        href: "/concedent/org-1/concessions/concession-1/execution-info/execution-info-1/1",
        label: "1 Информация за концедента",
    },
];
const sectionIdByNodeId = { "grantor.name": "1" };
const validateButtonLabel = "Валидирай";

function renderComponent(status: PublicationFormStatus) {
    return renderWithLocalization(
        <AutoValidateExecutionInfo
            executionInfoId={executionInfoId}
            sectionIdByNodeId={sectionIdByNodeId}
            sections={sections}
            status={status}
        />,
    );
}

describe("AutoValidateExecutionInfo", () => {
    beforeEach(() => {
        refreshMock.mockReset();
        validateMock.mockReset();
        validateMock.mockResolvedValue({
            isSuccess: true,
            value: { passed: true, issues: [] },
        });
    });

    describe("success", () => {
        it("validates a draft once on mount and re-reads the page when it passes", async () => {
            // Arrange / Act
            const { container, getByRole } = renderComponent(
                PublicationFormStatus.Draft,
            );

            // Assert
            await waitFor(() => expect(validateMock).toHaveBeenCalledTimes(1));
            expect(validateMock).toHaveBeenCalledWith({ executionInfoId });
            await waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1));
            expect(
                getByRole("button", { name: validateButtonLabel }),
            ).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("never validates a form that already holds the checkpoint", async () => {
            // Arrange / Act
            const { getByRole, getByText } = renderComponent(
                PublicationFormStatus.ReadyToSubmit,
            );

            // Assert
            expect(
                getByRole("button", { name: validateButtonLabel }),
            ).toBeVisible();
            expect(
                getByText("Формулярът е валиден и може да бъде публикуван."),
            ).toBeVisible();
            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(validateMock).not.toHaveBeenCalled();
        });

        it("links each failing section when the automatic validation fails", async () => {
            // Arrange
            validateMock.mockResolvedValue({
                isSuccess: true,
                value: {
                    passed: false,
                    issues: [
                        {
                            ruleId: "required",
                            severity: "error",
                            nodeKey: "grantor.name#0",
                            nodeLabelKey:
                                "str_bg_form_concession_execution_info_field_grantor_name",
                            rawMessage: "Required",
                        },
                    ],
                },
            });

            // Act
            const { findByRole } = renderComponent(PublicationFormStatus.Draft);

            // Assert
            expect(
                await findByRole("link", {
                    name: `Към раздел „${sections[0].label}“`,
                }),
            ).toHaveAttribute("href", sections[0].href);
            expect(refreshMock).not.toHaveBeenCalled();
        });
    });
});
