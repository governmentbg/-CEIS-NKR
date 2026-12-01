import { describe, expect, it } from "vitest";

import type { Prisma } from "@/generated/prisma/client";
import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";

import { createUuid } from "../../../domain/ids";
import { type OmitAuditFields, prisma } from "../../../infrastructure/database";
import { publicationFormService } from "../../application/publication-form-service";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

const singleRowPage = 1;
const generousPageSize = 1000;

// A page is ordered by `updatedAt` then `id`, so these specs pin `updatedAt`
// far in the past: every other spec's rows carry a real timestamp and therefore
// sort behind them, whatever else the shared database holds by then.
const firstInPageOrder = new Date("2000-01-01T00:00:00.000Z");
const secondInPageOrder = new Date("2000-01-01T00:00:01.000Z");
const thirdInPageOrder = new Date("2000-01-01T00:00:02.000Z");

// Publishing a notice for real means driving a provider, and for the TED family
// an external submission; the work list cares only about the state that leaves
// behind, so these specs write that state directly.
async function createPublishedFormMissingItsDocument(
    formKey: string,
    updatedAt?: Date,
): Promise<string> {
    await signInAsSeededSystemAdministrator();

    const createResult = await publicationFormService.createForm({
        formKey,
        seed: {},
    });
    expectSuccessResult(createResult);

    const publicationFormId = createResult.value.formId;

    const form = await prisma.publicationForm.update({
        where: { id: publicationFormId },
        data: {
            status: PublicationFormStatus.Published,
            ...(updatedAt ? { updatedAt } : {}),
        },
        select: { answers: true, providerVersion: true },
    });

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

    return publicationFormId;
}

describe("publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument", () => {
    describe("success", () => {
        // The work list carries every module's forms, and each sweep restarts
        // from its first page. Were the caller's keys applied after the page
        // instead of inside the query, another module's backlog would fill the
        // page and the caller's own forms behind it would go unswept on every
        // run — so the caller's form is deliberately put behind two forms it
        // does not own, and only one row is asked for.
        it("returns a named form that two unnamed forms are ordered ahead of, on a page of one", async () => {
            // Arrange
            const namedKey = BgPublicationFormKey.ConcessionAmendmentNotice;
            const unnamedKey = TedPublicationFormKey.ConcessionNotice;
            const firstUnnamedFormId =
                await createPublishedFormMissingItsDocument(
                    unnamedKey,
                    firstInPageOrder,
                );
            const secondUnnamedFormId =
                await createPublishedFormMissingItsDocument(
                    unnamedKey,
                    secondInPageOrder,
                );
            const namedFormId = await createPublishedFormMissingItsDocument(
                namedKey,
                thirdInPageOrder,
            );

            // Act
            const publicationFormIds =
                await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                    [namedKey],
                    singleRowPage,
                );

            // Assert
            expect(publicationFormIds).toEqual([namedFormId]);
            expect(publicationFormIds).not.toContain(firstUnnamedFormId);
            expect(publicationFormIds).not.toContain(secondUnnamedFormId);
        });

        it("leaves out a migrated form even when it holds a published submission", async () => {
            // Arrange
            const namedKey = BgPublicationFormKey.ConcessionAmendmentNotice;
            const migratedFormId = await createPublishedFormMissingItsDocument(
                namedKey,
                firstInPageOrder,
            );
            await prisma.publicationForm.update({
                where: { id: migratedFormId },
                data: { isMigrated: true, updatedAt: firstInPageOrder },
            });

            // Act
            const publicationFormIds =
                await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                    [namedKey],
                    generousPageSize,
                );

            // Assert
            expect(publicationFormIds).not.toContain(migratedFormId);
        });

        it("returns no candidates for a caller that names no keys", async () => {
            // Arrange
            const namedKey = BgPublicationFormKey.ConcessionAmendmentNotice;
            await createPublishedFormMissingItsDocument(namedKey);

            // Act
            const publicationFormIds =
                await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                    [],
                    generousPageSize,
                );

            // Assert
            expect(publicationFormIds).toEqual([]);
        });
    });
});
