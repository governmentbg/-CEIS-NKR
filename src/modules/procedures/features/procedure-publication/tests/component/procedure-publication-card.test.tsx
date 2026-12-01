import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { ProcedurePublicationCard } from "../../components/procedure-publication-card";

// The export and delete Server Actions reach authorization and the database,
// and the router only exists inside the app shell; these tests only render the
// card and open its menu, so all three are stubbed.
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock(
    "../../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action",
    () => ({ exportProcedurePublicationPdfAction: vi.fn() }),
);
vi.mock(
    "../../application/delete-procedure-opening-notice/delete-procedure-opening-notice.action",
    () => ({ deleteProcedureOpeningNoticeAction: vi.fn() }),
);

const procedureId = "proc-1";
const procedurePublicationId = "publication-1";
const href =
    "/concedent/org-1/procedures/proc-1/publication-form/publication-1/section-1";
const noticeTitle =
    "Обявление за откриване на процедура за определяне на концесионер";
const corrigendumTitle = "Обявление за поправка";
const publishedLabel = "Публикувано";
const actionsLabel = "Действия с обявлението";
const viewLabel = "Виж обявлението";
const openLabel = "Отвори обявлението";
const downloadLabel = "Изтегляне в PDF";
const downloadConsolidatedLabel = "Изтегляне на консолидираната версия";
const deleteLabel = "Изтриване на обявлението";
const unknownFormMessage = "Непознат формуляр за публикуване.";
const noDataLabel = "Няма данни";
const stateGazetteIssue = {
    issueNumber: "62",
    issueDate: new Date("2026-07-28T00:00:00.000Z"),
};
const stateGazetteSummary =
    "Обнародвано в Държавен вестник, бр. 62 от 28.07.2026";
const noticePublishedAt = new Date("2026-09-11T00:00:00.000Z");
const noticePublishedAtText = "Публикувано на 11.09.2026";
const corrigendumPublishedAt = new Date("2026-09-15T00:00:00.000Z");
const corrigendumPublishedAtText = "Публикувано на 15.09.2026";
const correctsNoticeText = "Коригира обявлението, публикувано на 11.09.2026";
const correctsCorrigendumText =
    "Коригира обявлението, публикувано на 15.09.2026";
const publishedAtPattern = /^Публикувано на/;
const mintedPublicationNumber = "F-000123";
const mintedPublicationNumberText = "Номер на публикацията: F-000123";

describe("ProcedurePublicationCard", () => {
    describe("success", () => {
        it("renders a published notice with its publication date, Държавен вестник issue and a title link to the form", async () => {
            // Arrange / Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <ProcedurePublicationCard
                    hasConsolidatedVersion={false}
                    correctedPublicationPublishedAt={null}
                    formTitleKeyword={
                        str.procedures.publication.formNames.bgp001
                    }
                    href={href}
                    hasDocument={false}
                    isDeletable={false}
                    isMigrated={false}
                    procedureId={procedureId}
                    procedurePublicationId={procedurePublicationId}
                    publicationNumber={null}
                    publishedAt={noticePublishedAt}
                    stateGazetteIssue={stateGazetteIssue}
                    status={PublicationFormStatus.Published}
                    statusKeyword={str.publicationForms.statuses.published}
                />,
            );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: noticeTitle }),
            ).toBeVisible();
            expect(getByRole("link", { name: noticeTitle })).toHaveAttribute(
                "href",
                href,
            );
            expect(getByText(publishedLabel)).toBeVisible();
            expect(getByText(noticePublishedAtText)).toBeVisible();
            expect(getByText(stateGazetteSummary)).toBeVisible();
            expect(getByRole("button", { name: actionsLabel })).toBeEnabled();
            await expectNoAccessibilityViolations(container);
        });

        it("renders a published notice's minted publication number", async () => {
            // Arrange / Act
            const { container, getByText } = renderWithLocalization(
                <ProcedurePublicationCard
                    hasConsolidatedVersion={false}
                    correctedPublicationPublishedAt={null}
                    formTitleKeyword={
                        str.procedures.publication.formNames.bgp001
                    }
                    href={href}
                    hasDocument={false}
                    isDeletable={false}
                    isMigrated={false}
                    procedureId={procedureId}
                    procedurePublicationId={procedurePublicationId}
                    publicationNumber={mintedPublicationNumber}
                    publishedAt={noticePublishedAt}
                    stateGazetteIssue={stateGazetteIssue}
                    status={PublicationFormStatus.Published}
                    statusKeyword={str.publicationForms.statuses.published}
                />,
            );

            // Assert
            expect(getByText(mintedPublicationNumberText)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("offers viewing and downloading a published notice from the actions menu", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.publication.formNames.bgp001
                        }
                        href={href}
                        hasDocument={false}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={noticePublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: viewLabel }),
            ).toHaveAttribute("href", href);
            expect(
                getByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
        });

        it("offers deleting the procedure's own draft notice from the actions menu", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByText } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.publication.formNames
                                .tedPinCfcSocial14
                        }
                        href={href}
                        hasDocument={false}
                        isDeletable
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Draft}
                        statusKeyword={str.publicationForms.statuses.draft}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(queryByText(publishedAtPattern)).toBeNull();
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toHaveAttribute("href", href);
            expect(getByRole("menuitem", { name: deleteLabel })).toBeVisible();
        });

        it("renders a published corrigendum with its own publication date and the date of the notice it corrects", async () => {
            // Arrange / Act
            const { container, getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={noticePublishedAt}
                        formTitleKeyword={
                            str.procedures.publication.formNames
                                .bgp001CorrigendumNotice
                        }
                        href={href}
                        hasDocument={false}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={corrigendumPublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: corrigendumTitle }),
            ).toBeVisible();
            expect(getByText(corrigendumPublishedAtText)).toBeVisible();
            expect(getByText(correctsNoticeText)).toBeVisible();
            expect(queryByText(stateGazetteSummary)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("renders a draft corrigendum without a publication date and offers opening it from the actions menu", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText, findByRole, queryByText } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={corrigendumPublishedAt}
                        formTitleKeyword={
                            str.procedures.publication.formNames
                                .bgp001CorrigendumNotice
                        }
                        href={href}
                        hasDocument={false}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Draft}
                        statusKeyword={str.publicationForms.statuses.draft}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(getByText(correctsCorrigendumText)).toBeVisible();
            expect(queryByText(publishedAtPattern)).toBeNull();
            expect(
                await findByRole("menuitem", { name: openLabel }),
            ).toHaveAttribute("href", href);
        });

        it("offers both the correction notice and its consolidated version from one corrigendum card", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, getAllByRole, findByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        correctedPublicationPublishedAt={noticePublishedAt}
                        formTitleKeyword={
                            str.procedures.publication.formNames
                                .bgp001CorrigendumNotice
                        }
                        hasConsolidatedVersion={true}
                        hasDocument={true}
                        href={href}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={corrigendumPublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(getAllByRole("heading", { level: 2 })).toHaveLength(1);
            expect(
                getByRole("heading", { level: 2, name: corrigendumTitle }),
            ).toBeVisible();
            expect(
                await findByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(
                getByRole("menuitem", { name: downloadConsolidatedLabel }),
            ).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("does not offer a consolidated version on a card without one", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.publication.formNames.bgp001
                        }
                        hasConsolidatedVersion={false}
                        hasDocument={true}
                        href={href}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={noticePublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(
                queryByRole("menuitem", { name: downloadConsolidatedLabel }),
            ).toBeNull();
        });

        it("renders a migrated notice as a row that does not open the form, with a download button in place of the actions menu", async () => {
            // Arrange / Act
            const { container, getByRole, getByText, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.publication.formNames.bgp001
                        }
                        hasDocument={true}
                        href={null}
                        isDeletable={false}
                        isMigrated={true}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={mintedPublicationNumber}
                        publishedAt={noticePublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: noticeTitle }),
            ).toBeVisible();
            expect(queryByRole("link", { name: noticeTitle })).toBeNull();
            expect(getByText(mintedPublicationNumberText)).toBeVisible();
            expect(getByRole("button", { name: downloadLabel })).toBeEnabled();
            expect(queryByRole("button", { name: actionsLabel })).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("offers both the correction notice and its consolidated version from a migrated corrigendum card that does not open the form", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        correctedPublicationPublishedAt={noticePublishedAt}
                        formTitleKeyword={
                            str.procedures.publication.formNames
                                .bgp001CorrigendumNotice
                        }
                        hasConsolidatedVersion={true}
                        hasDocument={true}
                        href={null}
                        isDeletable={false}
                        isMigrated={true}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={corrigendumPublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: actionsLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(
                getByRole("menuitem", { name: downloadConsolidatedLabel }),
            ).toBeVisible();
            expect(queryByRole("menuitem", { name: viewLabel })).toBeNull();
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
            expect(queryByRole("link", { name: corrigendumTitle })).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("renders the no-data copy in place of the PDF of a migrated notice that has none", async () => {
            // Arrange / Act
            const { container, getByText, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.publication.formNames.bgp001
                        }
                        hasDocument={false}
                        href={null}
                        isDeletable={false}
                        isMigrated={true}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={noticePublishedAt}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Published}
                        statusKeyword={str.publicationForms.statuses.published}
                    />,
                );

            // Assert
            expect(getByText(noDataLabel)).toBeVisible();
            expect(queryByRole("button")).toBeNull();
            expect(queryByRole("link")).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("renders an unknown form without a link or actions", async () => {
            // Arrange / Act
            const { container, getByText, queryByRole } =
                renderWithLocalization(
                    <ProcedurePublicationCard
                        hasConsolidatedVersion={false}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.procedures.detail.nav.publicationForm
                        }
                        href={null}
                        hasDocument={false}
                        isDeletable={false}
                        isMigrated={false}
                        procedureId={procedureId}
                        procedurePublicationId={procedurePublicationId}
                        publicationNumber={null}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={null}
                        statusKeyword={null}
                    />,
                );

            // Assert
            expect(getByText(unknownFormMessage)).toBeVisible();
            expect(queryByRole("link")).toBeNull();
            expect(queryByRole("button")).toBeNull();
            await expectNoAccessibilityViolations(container);
        });
    });
});
