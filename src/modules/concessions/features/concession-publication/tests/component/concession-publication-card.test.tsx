import { within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import { success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { deleteConcessionAmendmentNoticeAction } from "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice.action";
import { deleteConcessionAwardNoticeAction } from "../../application/delete-concession-award-notice/delete-concession-award-notice.action";
import { ConcessionPublicationCard } from "../../components/concession-publication-card";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

// The export and delete Server Actions reach authorization and the database,
// and the router only exists inside the app shell; these tests only render the
// card and open its menu, so all three are stubbed.
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock(
    "../../application/export-concession-publication-pdf/export-concession-publication-pdf.action",
    () => ({ exportConcessionPublicationPdfAction: vi.fn() }),
);
vi.mock(
    "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice.action",
    () => ({ deleteConcessionAmendmentNoticeAction: vi.fn() }),
);
vi.mock(
    "../../application/delete-concession-award-notice/delete-concession-award-notice.action",
    () => ({ deleteConcessionAwardNoticeAction: vi.fn() }),
);

const concessionId = "concession-1";
const concessionPublicationId = "publication-1";
const href =
    "/concedent/org-1/concessions/concession-1/publication-form/publication-1/section-1";
const awardNoticeTitle = "Обявление за възложена концесия";
const amendmentNoticeTitle = "Обявление за изменение на възложена концесия";
const lotFormTitle =
    "Формуляр за откриване на партида на концесия за добив на подземни богатства, предоставена по реда на Закона за подземните богатства";
const publishedLabel = "Публикувано";
const finalizedLabel = "Финализиран";
const noticeActionsLabel = "Действия с обявлението";
const formActionsLabel = "Действия с формуляра";
const viewNoticeLabel = "Виж обявлението";
const openNoticeLabel = "Отвори обявлението";
const viewFormLabel = "Виж формуляра";
const downloadLabel = "Изтегляне в PDF";
const deleteLabel = "Изтриване на обявлението";
const deleteAwardNoticeDialogTitle =
    "Изтриване на черновата на обявлението за възлагане";
const deleteAmendmentNoticeDialogTitle =
    "Изтриване на обявлението за изменение";
const deleteLotFormLabel = "Изтриване на формуляра";
const deleteLotFormDialogTitle = "Изтриване на черновата на формуляра";
const deleteLotFormAmendmentDialogTitle =
    "Изтриване на черновата на формуляра при изменение";
const annex4LotFormTitle =
    "Формуляр с основни данни за концесия по Приложение № 4 към чл. 26 от ЗК";
const noDataLabel = "Няма данни";
const stateGazetteIssue = {
    issueNumber: "62",
    issueDate: new Date("2026-07-28T00:00:00.000Z"),
};
const stateGazetteSummary =
    "Обнародвано в Държавен вестник, бр. 62 от 28.07.2026";
const awardNoticePublishedAt = new Date("2026-09-11T00:00:00.000Z");
const awardNoticePublishedAtText = "Публикувано на 11.09.2026";
const amendmentNoticePublishedAt = new Date("2026-09-15T00:00:00.000Z");
const amendmentNoticePublishedAtText = "Публикувано на 15.09.2026";
const amendsNoticeText = "Изменя обявлението, публикувано на 11.09.2026";
const lotFormFinalizedAtText = "Финализиран на 11.09.2026";
const publishedAtPattern = /^Публикувано на/;
const mintedPublicationNumber = "F-000123";
const mintedPublicationNumberText = "Номер на публикацията: F-000123";

const publishedProps = {
    concessionId,
    concessionPublicationId,
    kind: ConcessionPublicationKind.AwardNotice,
    href,
    hasDocument: false,
    isDeletable: false,
    isMigrated: false,
    isLotForm: false,
    isLotFormConcession: false,
    publicationNumber: null,
    status: PublicationFormStatus.Published,
    statusKeyword: str.publicationForms.statuses.published,
} as const;

const deleteConcessionAwardNoticeActionMock = vi.mocked(
    deleteConcessionAwardNoticeAction,
);
const deleteConcessionAmendmentNoticeActionMock = vi.mocked(
    deleteConcessionAmendmentNoticeAction,
);

beforeEach(() => {
    vi.clearAllMocks();
    deleteConcessionAwardNoticeActionMock.mockResolvedValue(success());
    deleteConcessionAmendmentNoticeActionMock.mockResolvedValue(success());
});

describe("ConcessionPublicationCard", () => {
    describe("success", () => {
        it("renders a published award notice with its publication date, Държавен вестник issue and a title link to the form", async () => {
            // Arrange / Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <ConcessionPublicationCard
                    {...publishedProps}
                    correctedPublicationPublishedAt={null}
                    formTitleKeyword={
                        str.concessions.publication.formNames.bgAwardNotice
                    }
                    publishedAt={awardNoticePublishedAt}
                    stateGazetteIssue={stateGazetteIssue}
                />,
            );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: awardNoticeTitle }),
            ).toBeVisible();
            expect(
                getByRole("link", { name: awardNoticeTitle }),
            ).toHaveAttribute("href", href);
            expect(getByText(publishedLabel)).toBeVisible();
            expect(getByText(awardNoticePublishedAtText)).toBeVisible();
            expect(getByText(stateGazetteSummary)).toBeVisible();
            expect(
                getByRole("button", { name: noticeActionsLabel }),
            ).toBeEnabled();
            await expectNoAccessibilityViolations(container);
        });

        it("offers viewing and downloading a published notice and never deleting it", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames.bgAwardNotice
                        }
                        publishedAt={awardNoticePublishedAt}
                        stateGazetteIssue={null}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: noticeActionsLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: viewNoticeLabel }),
            ).toHaveAttribute("href", href);
            expect(
                getByRole("menuitem", { name: downloadLabel }),
            ).toBeVisible();
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
        });

        it("renders a migrated notice as a row that does not open the form, with a download button in place of the actions menu", async () => {
            // Arrange / Act
            const { container, getByRole, queryByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames.bgAwardNotice
                        }
                        hasDocument={true}
                        href={null}
                        isMigrated={true}
                        publishedAt={awardNoticePublishedAt}
                        stateGazetteIssue={null}
                    />,
                );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: awardNoticeTitle }),
            ).toBeVisible();
            expect(queryByRole("link", { name: awardNoticeTitle })).toBeNull();
            expect(getByRole("button", { name: downloadLabel })).toBeEnabled();
            expect(
                queryByRole("button", { name: noticeActionsLabel }),
            ).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("renders the no-data copy in place of the PDF of a migrated notice that has none", async () => {
            // Arrange / Act
            const { container, getByText, queryByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames.bgAwardNotice
                        }
                        href={null}
                        isMigrated={true}
                        publishedAt={awardNoticePublishedAt}
                        stateGazetteIssue={null}
                    />,
                );

            // Assert
            expect(getByText(noDataLabel)).toBeVisible();
            expect(queryByRole("button")).toBeNull();
            expect(queryByRole("link")).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("renders a published amendment notice with its own publication date and the date of the notice it amends", async () => {
            // Arrange / Act
            const { container, getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={awardNoticePublishedAt}
                        formTitleKeyword={
                            str.concessions.publication.formNames
                                .bgAmendmentNotice
                        }
                        kind={ConcessionPublicationKind.AmendmentNotice}
                        publishedAt={amendmentNoticePublishedAt}
                        stateGazetteIssue={null}
                    />,
                );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: amendmentNoticeTitle }),
            ).toBeVisible();
            expect(getByText(amendmentNoticePublishedAtText)).toBeVisible();
            expect(getByText(amendsNoticeText)).toBeVisible();
            expect(queryByText(stateGazetteSummary)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("offers opening and deleting the amendment's draft notice and shows no publication date", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, getByText, findByRole, queryByText } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={awardNoticePublishedAt}
                        formTitleKeyword={
                            str.concessions.publication.formNames
                                .bgAmendmentNotice
                        }
                        isDeletable
                        kind={ConcessionPublicationKind.AmendmentNotice}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Draft}
                        statusKeyword={str.publicationForms.statuses.draft}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: noticeActionsLabel }));

            // Assert
            expect(getByText(amendsNoticeText)).toBeVisible();
            expect(queryByText(publishedAtPattern)).toBeNull();
            expect(
                await findByRole("menuitem", { name: openNoticeLabel }),
            ).toHaveAttribute("href", href);
            expect(getByRole("menuitem", { name: deleteLabel })).toBeVisible();
        });

        it("confirms deleting the amendment's draft notice under the amendment-notice title", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <ConcessionPublicationCard
                    {...publishedProps}
                    correctedPublicationPublishedAt={awardNoticePublishedAt}
                    formTitleKeyword={
                        str.concessions.publication.formNames.bgAmendmentNotice
                    }
                    isDeletable
                    kind={ConcessionPublicationKind.AmendmentNotice}
                    publishedAt={null}
                    stateGazetteIssue={null}
                    status={PublicationFormStatus.Draft}
                    statusKeyword={str.publicationForms.statuses.draft}
                />,
            );
            await user.click(getByRole("button", { name: noticeActionsLabel }));

            // Act
            await user.click(
                await findByRole("menuitem", { name: deleteLabel }),
            );

            // Assert
            expect(
                await findByRole("dialog", {
                    name: deleteAmendmentNoticeDialogTitle,
                }),
            ).toBeVisible();
        });

        // A ЗПБ/ЗВ amendment is carried by a Формуляр при изменение that is
        // never announced, so nothing on its card may call it an обявление
        // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it("confirms deleting a ЗПБ/ЗВ amendment's draft form under the amendment-form title without naming a notice", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole } = renderWithLocalization(
                <ConcessionPublicationCard
                    {...publishedProps}
                    correctedPublicationPublishedAt={awardNoticePublishedAt}
                    formTitleKeyword={
                        str.concessions.publication.formNames.lotFormAmendment
                    }
                    isDeletable
                    isLotForm
                    isLotFormConcession
                    kind={ConcessionPublicationKind.AmendmentNotice}
                    publishedAt={null}
                    stateGazetteIssue={null}
                    status={PublicationFormStatus.Draft}
                    statusKeyword={str.publicationForms.statuses.draft}
                />,
            );
            await user.click(getByRole("button", { name: formActionsLabel }));

            // Act
            await user.click(
                await findByRole("menuitem", { name: deleteLotFormLabel }),
            );

            // Assert
            const dialog = await findByRole("dialog", {
                name: deleteLotFormAmendmentDialogTitle,
            });
            expect(dialog).toBeVisible();
            expect(dialog).not.toHaveTextContent(/[Оо]бявлени/);
            await expectNoAccessibilityViolations(document.body);
        });

        // A concession's own drafted award notice is deletable too: its form
        // key fixes the regime and locks the Annex 4 subject, so the way back
        // out of a wrong choice is to give the notice up
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it("offers opening and deleting a drafted award notice and confirms it under the award-notice title", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, findByRole } = renderWithLocalization(
                <ConcessionPublicationCard
                    {...publishedProps}
                    correctedPublicationPublishedAt={null}
                    formTitleKeyword={
                        str.concessions.publication.formNames.tedCanSocial35
                    }
                    isDeletable
                    kind={ConcessionPublicationKind.AwardNotice}
                    publishedAt={null}
                    stateGazetteIssue={null}
                    status={PublicationFormStatus.Draft}
                    statusKeyword={str.publicationForms.statuses.draft}
                />,
            );
            await expectNoAccessibilityViolations(container);
            await user.click(getByRole("button", { name: noticeActionsLabel }));
            expect(
                await findByRole("menuitem", { name: openNoticeLabel }),
            ).toHaveAttribute("href", href);

            // Act
            await user.click(getByRole("menuitem", { name: deleteLabel }));

            // Assert
            expect(
                await findByRole("dialog", {
                    name: deleteAwardNoticeDialogTitle,
                }),
            ).toBeVisible();
        });

        it("offers deleting a drafted Annex 4 Формуляр under the Формуляр wording and deletes it through the award-notice action", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames
                                .zkAnnex4OpenConcessionLot
                        }
                        isDeletable
                        isLotForm
                        kind={ConcessionPublicationKind.AwardNotice}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Draft}
                        statusKeyword={str.publicationForms.statuses.draft}
                    />,
                );
            await user.click(getByRole("button", { name: formActionsLabel }));
            const deleteMenuItem = await findByRole("menuitem", {
                name: deleteLotFormLabel,
            });
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
            await user.click(deleteMenuItem);
            const dialog = await findByRole("dialog", {
                name: deleteLotFormDialogTitle,
            });

            // Act
            await user.click(
                within(dialog).getByRole("button", {
                    name: deleteLotFormLabel,
                }),
            );

            // Assert
            expect(
                getByRole("heading", { level: 2, name: annex4LotFormTitle }),
            ).toBeVisible();
            expect(deleteConcessionAwardNoticeActionMock).toHaveBeenCalledWith({
                concessionId,
            });
            expect(
                deleteConcessionAmendmentNoticeActionMock,
            ).not.toHaveBeenCalled();
        });

        it("never offers deleting an award notice that is not deletable", async () => {
            // Arrange
            const user = userEvent.setup();
            const { getByRole, findByRole, queryByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames.tedCanSocial35
                        }
                        isDeletable={false}
                        kind={ConcessionPublicationKind.AwardNotice}
                        publishedAt={null}
                        stateGazetteIssue={null}
                        status={PublicationFormStatus.Submitted}
                        statusKeyword={str.publicationForms.statuses.submitted}
                    />,
                );

            // Act
            await user.click(getByRole("button", { name: noticeActionsLabel }));

            // Assert
            expect(
                await findByRole("menuitem", { name: viewNoticeLabel }),
            ).toHaveAttribute("href", href);
            expect(queryByRole("menuitem", { name: deleteLabel })).toBeNull();
        });

        it("renders a published notice's minted publication number", async () => {
            // Arrange / Act
            const { container, getByText } = renderWithLocalization(
                <ConcessionPublicationCard
                    {...publishedProps}
                    correctedPublicationPublishedAt={null}
                    formTitleKeyword={
                        str.concessions.publication.formNames.bgAwardNotice
                    }
                    publicationNumber={mintedPublicationNumber}
                    publishedAt={awardNoticePublishedAt}
                    stateGazetteIssue={null}
                />,
            );

            // Assert
            expect(getByText(mintedPublicationNumberText)).toBeVisible();
            await expectNoAccessibilityViolations(container);
        });

        it("renders a finalized ЗПБ Формуляр with the финализиран wording", async () => {
            // Arrange
            const user = userEvent.setup();
            const { container, getByRole, getByText, findByRole } =
                renderWithLocalization(
                    <ConcessionPublicationCard
                        {...publishedProps}
                        correctedPublicationPublishedAt={null}
                        formTitleKeyword={
                            str.concessions.publication.formNames
                                .zpbOpenConcessionLot
                        }
                        isLotForm
                        publishedAt={awardNoticePublishedAt}
                        stateGazetteIssue={null}
                        statusKeyword={str.publicationForms.statuses.finalized}
                    />,
                );
            await expectNoAccessibilityViolations(container);

            // Act
            await user.click(getByRole("button", { name: formActionsLabel }));

            // Assert
            expect(
                getByRole("heading", { level: 2, name: lotFormTitle }),
            ).toBeVisible();
            expect(getByText(finalizedLabel)).toBeVisible();
            expect(getByText(lotFormFinalizedAtText)).toBeVisible();
            expect(
                await findByRole("menuitem", { name: viewFormLabel }),
            ).toHaveAttribute("href", href);
        });
    });
});
