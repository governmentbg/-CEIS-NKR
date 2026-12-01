import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import type { ConcessionAmendmentView } from "../../../../application/get-concession-amendment-view/get-concession-amendment-view";
import { ConcessionAmendmentActions } from "../../concession-amendment-actions";
import { ConcessionAmendmentBanner } from "../../concession-amendment-banner";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const organizationId = "11111111-1111-7111-8111-111111111111";
const amendmentId = "22222222-2222-7222-8222-222222222222";
const originalConcessionId = "33333333-3333-7333-8333-333333333333";
const discardLabel = "Отхвърляне на изменение";
const notDiscardableMessage =
    "Работното копие за преглед и допълване на мигрирана концесия не може да бъде отхвърлено.";
const workingCopyBanner =
    "Работно копие за преглед и допълване на мигрираната концесия. Прегледайте и допълнете основните данни и формуляра, след което финализирайте прегледа и допълването. Промените се прилагат към концесията след финализирането.";
const lotFormBanner = "Промените се прилагат при публикуване на изменението.";

function buildAmendmentView(
    isEnrichmentWorkingCopy: boolean,
): ConcessionAmendmentView {
    return {
        kind: "amendment",
        amendmentId,
        originalConcessionId,
        canDiscard: true,
        isEnrichmentWorkingCopy,
    };
}

describe("ConcessionAmendmentActions", () => {
    describe("success", () => {
        it("keeps discard available on an ordinary amendment", () => {
            // Arrange
            const view = buildAmendmentView(false);

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionAmendmentActions
                    organizationId={organizationId}
                    view={view}
                />,
            );

            // Assert
            expect(getByRole("button", { name: discardLabel })).toBeEnabled();
        });

        it("shows discard disabled on the enrichment working copy and explains why", async () => {
            // Arrange
            const user = userEvent.setup();
            const view = buildAmendmentView(true);

            // Act
            const { container, findByText, getByRole } = renderWithLocalization(
                <ConcessionAmendmentActions
                    organizationId={organizationId}
                    view={view}
                />,
            );
            await user.tab();

            // Assert
            expect(getByRole("button", { name: discardLabel })).toBeDisabled();
            expect(await findByText(notDiscardableMessage)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });
    });
});

describe("ConcessionAmendmentBanner", () => {
    describe("success", () => {
        it("describes the enrichment working copy", () => {
            // Arrange
            const isEnrichmentWorkingCopy = true;

            // Act
            const { getByText, queryByText } = renderWithLocalization(
                <ConcessionAmendmentBanner
                    isEnrichmentWorkingCopy={isEnrichmentWorkingCopy}
                    isLotFormConcession
                    organizationId={organizationId}
                    originalConcessionId={originalConcessionId}
                />,
            );

            // Assert
            expect(getByText(workingCopyBanner)).toBeVisible();
            expect(queryByText(lotFormBanner)).toBeNull();
        });

        it("describes an ordinary ЗПБ/ЗВ amendment", () => {
            // Arrange
            const isEnrichmentWorkingCopy = false;

            // Act
            const { getByText, queryByText } = renderWithLocalization(
                <ConcessionAmendmentBanner
                    isEnrichmentWorkingCopy={isEnrichmentWorkingCopy}
                    isLotFormConcession
                    organizationId={organizationId}
                    originalConcessionId={originalConcessionId}
                />,
            );

            // Assert
            expect(getByText(lotFormBanner)).toBeVisible();
            expect(queryByText(workingCopyBanner)).toBeNull();
        });
    });
});
