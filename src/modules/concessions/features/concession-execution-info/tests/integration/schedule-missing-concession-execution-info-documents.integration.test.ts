import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type OmitAuditFields,
    prisma,
} from "@/building-blocks/infrastructure/database";
import {
    BgPublicationFormKey,
    PublicationFormStatus,
    PublicationFormSubmissionStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Prisma } from "@/generated/prisma/client";
import { expectSuccessResult } from "@/tests/default-assertions";
import { enqueuePublicationFormDocumentMock } from "@/tests/integration/module-test-doubles";
import {
    attachConcessionExecutionInfo,
    createOfficerWithSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";

const { scheduleMissingConcessionExecutionInfoDocuments } = await import(
    "../../application/schedule-missing-concession-execution-info-documents/schedule-missing-concession-execution-info-documents"
);

const reportingYear = 2025;

// The sweep cares only about the state a publication leaves behind, so these
// specs write that state directly rather than drive the pipeline.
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

describe("scheduleMissingConcessionExecutionInfoDocuments", () => {
    beforeEach(() => {
        enqueuePublicationFormDocumentMock.mockReset();
    });

    describe("success", () => {
        it("schedules a published report that has no document yet, titled by its year and concession name", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { publicationFormId } = await attachConcessionExecutionInfo({
                concessionId,
                reportingYear,
            });
            await publishForm(publicationFormId);

            // Act
            const summary =
                await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            const { concessionName } =
                await prisma.concession.findUniqueOrThrow({
                    where: { id: concessionId },
                    select: { concessionName: true },
                });
            expect(enqueuePublicationFormDocumentMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.concessions.executionInfo.documentTitle,
                titleValues: { year: String(reportingYear), concessionName },
                fileNameKeyword: str.concessions.executionInfo.formTitle,
                fileNameValues: { year: String(reportingYear) },
            });
            expect(summary.scheduled).toBeGreaterThan(0);
        });

        it("leaves a published form no report owns unscheduled", async () => {
            // Arrange
            const createResult = await publicationFormService.createForm({
                formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                seed: {},
            });
            expectSuccessResult(createResult);
            const publicationFormId = createResult.value.formId;
            await publishForm(publicationFormId);

            // Act
            await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(scheduledFormIds()).not.toContain(publicationFormId);
        });

        it("leaves a published report with no published submission unscheduled", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { publicationFormId } = await attachConcessionExecutionInfo({
                concessionId,
                reportingYear,
            });
            await publishForm(publicationFormId, {
                withPublishedSubmission: false,
            });

            // Act
            await scheduleMissingConcessionExecutionInfoDocuments();

            // Assert
            expect(scheduledFormIds()).not.toContain(publicationFormId);
        });
    });
});
