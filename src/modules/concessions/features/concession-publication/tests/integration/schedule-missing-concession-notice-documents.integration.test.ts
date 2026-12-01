import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type OmitAuditFields,
    prisma,
} from "@/building-blocks/infrastructure/database";
import {
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Prisma } from "@/generated/prisma/client";
import { expectSuccessResult } from "@/tests/default-assertions";
import { enqueuePublicationFormDocumentMock } from "@/tests/integration/module-test-doubles";
import {
    attachConcessionAmendmentNotice,
    createOfficerWithSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

const { scheduleMissingConcessionNoticeDocuments } = await import(
    "../../application/schedule-missing-concession-notice-documents/schedule-missing-concession-notice-documents"
);

// Publishing a notice for real means driving a provider, and for the TED family
// an external submission; the sweep cares only about the state that leaves
// behind, so these specs write that state directly — the same reason
// procedure-publication keeps a testing repository.
async function publishForm(
    publicationFormId: string,
    {
        withPublishedSubmission = true,
    }: { withPublishedSubmission?: boolean } = {},
): Promise<void> {
    const form = await prisma.publicationForm.update({
        where: { id: publicationFormId },
        data: { status: PublicationFormStatus.Published },
        select: { answers: true, providerVersion: true },
    });

    if (!withPublishedSubmission) {
        return;
    }

    await prisma.publicationFormSubmission.create({
        data: {
            id: createUuid(),
            publicationFormId,
            attempt: 1,
            status: PublicationFormSubmissionStatus.Published,
            providerVersion: form.providerVersion,
            submittedAnswers: form.answers as Prisma.InputJsonValue,
            publishedAt: new Date(),
        } satisfies OmitAuditFields<Prisma.PublicationFormSubmissionUncheckedCreateInput> as Prisma.PublicationFormSubmissionUncheckedCreateInput,
    });
}

function scheduledFormIds(): string[] {
    return enqueuePublicationFormDocumentMock.mock.calls.map(
        ([job]) => job.publicationFormId,
    );
}

describe("scheduleMissingConcessionNoticeDocuments", () => {
    beforeEach(() => {
        enqueuePublicationFormDocumentMock.mockReset();
    });

    describe("success", () => {
        it("schedules a published concession notice that has no document yet", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { publicationFormId } = await attachConcessionAmendmentNotice(
                { concessionId },
            );
            await publishForm(publicationFormId);

            // Act
            const summary = await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.concessions.publication.formNames.bgAmendmentNotice,
            });
            expect(summary.scheduled).toBeGreaterThan(0);
        });

        it("leaves a published form no concession publication owns to its own module", async () => {
            // Arrange
            const createResult = await publicationFormService.createForm({
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                seed: {},
            });
            expectSuccessResult(createResult);
            const publicationFormId = createResult.value.formId;
            await publishForm(publicationFormId);

            // Act
            await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(scheduledFormIds()).not.toContain(publicationFormId);
        });

        it("leaves a published notice with no published submission unscheduled", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { publicationFormId } = await attachConcessionAmendmentNotice(
                { concessionId },
            );
            await publishForm(publicationFormId, {
                withPublishedSubmission: false,
            });

            // Act
            await scheduleMissingConcessionNoticeDocuments();

            // Assert
            expect(scheduledFormIds()).not.toContain(publicationFormId);
        });
    });
});
