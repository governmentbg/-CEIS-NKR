import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { formatDate } from "@/building-blocks/application/format";
import type { ProcedureBatchTimelineEntry } from "@/components/common/procedure-batch-timeline";
import { ProcedureBatchTimelineBadge } from "@/components/common/procedure-batch-timeline-badge";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

const originalId = "019ee082-1de6-7000-a92b-01af505a2b01";
const repeatId = "019ee082-1de6-7000-a92b-01af505a2b02";
const originalCreatedAt = new Date("2026-03-02T09:00:00.000Z");
const originalPublishedAt = new Date("2026-03-10T09:00:00.000Z");
const repeatCreatedAt = new Date("2026-09-01T09:00:00.000Z");
const original: ProcedureBatchTimelineEntry = {
    id: originalId,
    repeatOfProcedureId: null,
    status: "TERMINATED",
    createdAt: originalCreatedAt,
    publishedAt: originalPublishedAt,
    href: `/procedures/${originalId}`,
};
const repeat: ProcedureBatchTimelineEntry = {
    id: repeatId,
    repeatOfProcedureId: originalId,
    status: "DRAFT",
    createdAt: repeatCreatedAt,
    publishedAt: null,
    href: `/procedures/${repeatId}`,
};

describe("ProcedureBatchTimelineBadge", () => {
    describe("success", () => {
        it("lists the file's procedures with links to all but the current one", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, findByRole } = renderWithLocalization(
                <ProcedureBatchTimelineBadge
                    currentProcedureId={repeatId}
                    entries={[original, repeat]}
                />,
            );

            // Act
            await user.click(getByRole("button", { name: /Повторна · 2\/2/ }));

            // Assert
            const dialog = await findByRole("dialog");
            expect(
                getByRole("link", { name: "1. Първоначална" }),
            ).toHaveAttribute("href", original.href);
            expect(
                dialog.querySelector('[aria-current="true"]'),
            ).toHaveTextContent("2. Повторна");
            expect(dialog).toHaveTextContent(formatDate(originalCreatedAt));
            expect(dialog).toHaveTextContent(formatDate(originalPublishedAt));
            await expectNoAccessibilityViolations(container);
            await expectNoAccessibilityViolations(dialog);
        });

        it("leaves the creation date out of a public timeline", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <ProcedureBatchTimelineBadge
                    currentProcedureId={originalId}
                    entries={[
                        { ...original, createdAt: null },
                        { ...repeat, createdAt: null },
                    ]}
                />,
            );

            // Act
            await user.click(
                getByRole("button", { name: /Първоначална · 1\/2/ }),
            );

            // Assert
            const dialog = await findByRole("dialog");
            expect(dialog).not.toHaveTextContent("Създадена на");
            expect(dialog).toHaveTextContent("Публикувана на");
        });

        it("renders nothing for a file holding a single procedure", () => {
            // Act
            const { container } = renderWithLocalization(
                <ProcedureBatchTimelineBadge
                    currentProcedureId={originalId}
                    entries={[original]}
                />,
            );

            // Assert
            expect(container).toBeEmptyDOMElement();
        });
    });
});
