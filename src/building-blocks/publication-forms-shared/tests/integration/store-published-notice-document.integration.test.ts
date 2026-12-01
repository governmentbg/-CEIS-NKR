import { beforeEach, describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { renderNoticeMock } from "@/tests/integration/ted-enotice-client-test-double";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { str } from "../../../application/localization";
import { exportPublicationFormPdf } from "../../application/export/export-publication-form-pdf";
import { storePublishedNoticeDocument } from "../../application/export/store-published-notice-document";
import { publicationFormService } from "../../application/publication-form-service";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";

const titleKeyword = str.procedures.publication.formNames.tedCn19;
const publishedNoticeXml =
    "<ContractNotice>the notice exactly as published</ContractNotice>";
const renderedPdf = Buffer.from("%PDF-1.7 rendered by TED", "utf8");

async function createPublishedForm({
    withPublishedSubmission = true,
}: {
    withPublishedSubmission?: boolean;
} = {}): Promise<string> {
    await signInAsSeededSystemAdministrator();

    const createResult = await publicationFormService.createForm({
        formKey: TedPublicationFormKey.ConcessionNotice,
    });
    expectSuccessResult(createResult);

    const form = await publicationFormRepository.findById(
        createResult.value.formId,
    );

    if (!form) {
        throw new Error("Expected the created publication form.");
    }

    expectSuccessResult(form.beginSubmitting());
    expectSuccessResult(form.markSubmitted());
    expectSuccessResult(form.markPublished(new Date()));
    await publicationFormRepository.update(form);

    if (withPublishedSubmission) {
        const submissionResult = PublicationFormSubmission.create({
            publicationFormId: form.id,
            attempt: 1,
            providerVersion: form.providerVersion,
            noticeAuthorEmail: "notice.author@example.test",
            submittedAnswers: form.answers,
        });
        expectSuccessResult(submissionResult);

        const { submission } = submissionResult.value;
        expectSuccessResult(
            submission.attachSerializedOutput(publishedNoticeXml),
        );
        expectSuccessResult(submission.markSubmitted("notice-id", null));
        expectSuccessResult(
            submission.markPublished("00123456-2026", new Date(), null),
        );
        await publicationFormSubmissionRepository.create(submission);
    }

    return form.id;
}

describe("storePublishedNoticeDocument", () => {
    beforeEach(() => {
        renderNoticeMock.mockReset();
        renderNoticeMock.mockResolvedValue({
            status: 200,
            contentType: "application/pdf",
            content: renderedPdf,
        });
    });

    describe("success", () => {
        it("keeps a document rendered from the notice exactly as it was submitted", async () => {
            // Arrange
            const publicationFormId = await createPublishedForm();

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(renderNoticeMock).toHaveBeenCalledTimes(1);
            expect(renderNoticeMock.mock.calls[0][0].noticeXml).toBe(
                publishedNoticeXml,
            );

            const form =
                await publicationFormReadOnlyRepository.findById(
                    publicationFormId,
                );
            expect(form?.exportedDocumentId).toBe(result.value.documentId);
        });

        it("reuses the kept document instead of rendering the notice again", async () => {
            // Arrange
            const publicationFormId = await createPublishedForm();
            const first = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });
            expectSuccessResult(first);

            // Act
            const second = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(second);
            expect(second.value.documentId).toBe(first.value.documentId);
            expect(renderNoticeMock).toHaveBeenCalledTimes(1);
        });

        it("exports a published form as its kept document", async () => {
            // Arrange
            const publicationFormId = await createPublishedForm();

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.kind).toBe("stored");
        });
    });

    describe("failure", () => {
        it("rejects a published form with no published attempt to render", async () => {
            // Arrange
            const publicationFormId = await createPublishedForm({
                withPublishedSubmission: false,
            });

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.publishedNoticeUnavailable,
            );
            expect(renderNoticeMock).not.toHaveBeenCalled();
        });
    });
});
