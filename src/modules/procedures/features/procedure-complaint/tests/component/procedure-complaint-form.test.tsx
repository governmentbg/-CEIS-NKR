import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import type { ProcedureComplaintDetailView } from "../../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { ProcedureComplaintForm } from "../../components/procedure-complaint-form";
import { ComplainantType } from "../../domain/complainant-type";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";

// The form's Server Actions reach authorization and the database, and the
// router only exists inside the app shell; these tests only render, so all of
// them are stubbed.
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock(
    "../../application/fill-procedure-complaint/fill-procedure-complaint.action",
    () => ({ fillProcedureComplaintAction: vi.fn() }),
);
vi.mock(
    "../../application/publish-procedure-complaint/publish-procedure-complaint.action",
    () => ({ publishProcedureComplaintAction: vi.fn() }),
);
vi.mock(
    "../../application/get-complaint-document-download-url/get-complaint-document-download-url.action",
    () => ({ getComplaintDocumentDownloadUrlAction: vi.fn() }),
);

const downloadComplaintLabel = "Изтегли жалбата";
const chooseFilesLabel = "Изберете файлове или ги плъзнете тук";
const addDocumentDropZoneLabel = `Добавяне на придружаващ документ ${chooseFilesLabel}`;
const publishLabel = "Публикуване на жалбата";
const publishDialogDescription =
    "Жалбата ще бъде публикувана и документът ѝ ще стане публично достъпен на страницата на процедурата.";
const removeLabel = "Премахни";
const removedSectionTitle = "Раздел IV — Спиране на процедурата";
const publicNotice =
    "След публикуване на жалбата този документ става публично достъпен на страницата на процедурата, заедно с решенията и определенията на органите. Придружаващите документи не се публикуват.";
const attachmentName = "Приложение 1.pdf";
const reviewBodyLabel = "Разглеждащ орган";
const receiptDateLabel = "Дата на получаване от концедента";
const removedFieldLabels = [
    "ЕГН / ЕИК или чуждестранен идентификатор",
    "Адрес за кореспонденция",
    "Имейл",
    "Правно основание",
    "Описание",
];
const registrationLabelsByReviewBody = [
    {
        reviewBody: ComplaintReviewBody.Cpc,
        regNumberLabel: "Входящ номер в КЗК",
        submitDateLabel: "Дата на подаване в КЗК",
    },
    {
        reviewBody: ComplaintReviewBody.Sac,
        regNumberLabel: "Входящ номер във ВАС",
        submitDateLabel: "Дата на подаване във ВАС",
    },
];

function createComplaint(
    overrides: Partial<ProcedureComplaintDetailView> = {},
): ProcedureComplaintDetailView {
    return {
        id: "00000000-0000-0000-0000-000000000001",
        procedureId: "00000000-0000-0000-0000-000000000002",
        status: ProcedureComplaintStatus.Published,
        complainantType: ComplainantType.LegalEntity,
        complainantName: "Жалбоподател ЕООД",
        complainantRepresentative: "Иван Иванов",
        isParticipant: false,
        complaintRegNumber: "45",
        complaintSubmitDate: new Date("2026-09-08T00:00:00.000Z"),
        complaintReceiptDate: new Date("2026-09-08T00:00:00.000Z"),
        reviewBody: ComplaintReviewBody.Cpc,
        complaintSubject: [ComplaintSubject.OpeningDecision],
        complaintDocument: {
            documentId: "00000000-0000-0000-0000-000000000003",
            documentName: "Жалба 778.pdf",
        },
        additionalDocuments: [],
        decisions: [],
        ...overrides,
    };
}

function renderForm(
    complaint: ProcedureComplaintDetailView,
    isRepeatProcedure = false,
) {
    return renderWithLocalization(
        <ProcedureComplaintForm
            complaint={complaint}
            isRepeatProcedure={isRepeatProcedure}
        />,
    );
}

describe("ProcedureComplaintForm", () => {
    describe("success", () => {
        it("keeps a published complaint editable with its document downloadable", () => {
            // Arrange
            const complaint = createComplaint();

            // Act
            const { getAllByRole, getByRole } = renderForm(complaint);

            // Assert
            for (const radio of getAllByRole("radio")) {
                expect(radio).not.toHaveAttribute("aria-disabled");
            }
            expect(
                getByRole("button", { name: downloadComplaintLabel }),
            ).toBeEnabled();
            expect(
                getByRole("button", { name: addDocumentDropZoneLabel }),
            ).toBeEnabled();
        });

        it("names the opening-decision subject after the predecessor's termination decision on a repeat", () => {
            // Arrange
            const complaint = createComplaint();
            const isRepeatProcedure = true;

            // Act
            const { getByRole, queryByRole } = renderForm(
                complaint,
                isRepeatProcedure,
            );

            // Assert
            expect(
                getByRole("checkbox", {
                    name: "Решение за прекратяване и откриване на повторна процедура",
                }),
            ).toBeInTheDocument();
            expect(
                queryByRole("checkbox", {
                    name: "Решение за откриване на процедурата",
                }),
            ).toBeNull();
        });

        it("shows the public-visibility notice and no suspension section", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
            });

            // Act
            const { getByText, queryByRole } = renderForm(complaint);

            // Assert
            expect(getByText(publicNotice)).toBeInTheDocument();
            expect(
                queryByRole("heading", { name: removedSectionTitle }),
            ).toBeNull();
        });

        it("asks for neither the complainant's identifier, address and e-mail nor a legal basis and description", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
            });

            // Act
            const { queryByText } = renderForm(complaint);

            // Assert
            for (const label of removedFieldLabels) {
                expect(queryByText(label)).toBeNull();
            }
        });

        it.each(registrationLabelsByReviewBody)(
            "names $reviewBody in the registration number and filing date labels",
            ({ reviewBody, regNumberLabel, submitDateLabel }) => {
                // Arrange
                const complaint = createComplaint({
                    status: ProcedureComplaintStatus.Filled,
                    reviewBody,
                });

                // Act
                const { getByLabelText, getByText } = renderForm(complaint);

                // Assert
                expect(getByLabelText(regNumberLabel)).toHaveValue("45");
                expect(getByText(submitDateLabel)).toBeInTheDocument();
                expect(getByText(receiptDateLabel)).toBeInTheDocument();
            },
        );

        it("places the reviewing body before the registration fields", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
            });

            // Act
            const { getByText } = renderForm(complaint);

            // Assert
            expect(
                getByText(reviewBodyLabel).compareDocumentPosition(
                    getByText("Входящ номер в КЗК"),
                ),
            ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        });

        it("hides the registration fields until a reviewing body is chosen", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Draft,
                reviewBody: null,
            });

            // Act
            const { getByText, queryByText } = renderForm(complaint);

            // Assert
            expect(getByText(reviewBodyLabel)).toBeInTheDocument();
            expect(queryByText(receiptDateLabel)).toBeNull();
            for (const labels of registrationLabelsByReviewBody) {
                expect(queryByText(labels.regNumberLabel)).toBeNull();
                expect(queryByText(labels.submitDateLabel)).toBeNull();
            }
        });

        it("offers publishing only for a filled complaint", () => {
            // Arrange
            const filled = createComplaint({
                status: ProcedureComplaintStatus.Filled,
            });
            const draft = createComplaint({
                status: ProcedureComplaintStatus.Draft,
            });
            const published = createComplaint();

            // Act
            const filledForm = renderForm(filled);
            const publishOnFilled = filledForm.queryByRole("button", {
                name: publishLabel,
            });
            filledForm.unmount();
            const draftForm = renderForm(draft);
            const publishOnDraft = draftForm.queryByRole("button", {
                name: publishLabel,
            });
            draftForm.unmount();
            const publishedForm = renderForm(published);
            const publishOnPublished = publishedForm.queryByRole("button", {
                name: publishLabel,
            });

            // Assert
            expect(publishOnFilled).toBeEnabled();
            expect(publishOnDraft).toBeNull();
            expect(publishOnPublished).toBeNull();
        });

        it("opens the single publication dialog", async () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
            });
            const { getByRole, findByText } = renderForm(complaint);

            // Act
            fireEvent.click(getByRole("button", { name: publishLabel }));

            // Assert
            expect(
                await findByText(publishDialogDescription),
            ).toBeInTheDocument();
        });

        it("lists the accompanying documents with a remove button and a drop zone for the next one", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
                additionalDocuments: [
                    {
                        documentId: "00000000-0000-0000-0000-000000000005",
                        documentName: attachmentName,
                    },
                ],
            });

            // Act
            const { getByText, getByRole } = renderForm(complaint);

            // Assert
            expect(getByText(attachmentName)).toBeInTheDocument();
            expect(getByRole("button", { name: removeLabel })).toBeEnabled();
            expect(
                getByRole("button", { name: addDocumentDropZoneLabel }),
            ).toBeEnabled();
        });

        it("takes an accompanying document off the list when its remove button is pressed", () => {
            // Arrange
            const complaint = createComplaint({
                status: ProcedureComplaintStatus.Filled,
                additionalDocuments: [
                    {
                        documentId: "00000000-0000-0000-0000-000000000005",
                        documentName: attachmentName,
                    },
                ],
            });
            const { getByRole, queryByText } = renderForm(complaint);

            // Act
            fireEvent.click(getByRole("button", { name: removeLabel }));

            // Assert
            expect(queryByText(attachmentName)).toBeNull();
        });

        it("has no accessibility violations on a published complaint", async () => {
            // Arrange
            const complaint = createComplaint();

            // Act
            const { container } = renderForm(complaint);

            // Assert
            await expectNoAccessibilityViolations(container);
        });
    });
});
