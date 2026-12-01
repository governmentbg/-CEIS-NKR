import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";

import { ConcessionStatus } from "../../modules/concessions/features/concession/domain/concession-status";
import { updateConcessionDocumentCurrentVersionAction } from "../../modules/concessions/features/concession-documents/application/update-concession-document-current-version/update-concession-document-current-version.action";
import { updateConcessionDocumentStatusAction } from "../../modules/concessions/features/concession-documents/application/update-concession-document-status/update-concession-document-status.action";
import { ConcessionDocument } from "../../modules/concessions/features/concession-documents/domain/concession-document";
import { ConcessionDocumentType } from "../../modules/concessions/features/concession-documents/domain/concession-document-type";
import { concessionDocumentRepository } from "../../modules/concessions/features/concession-documents/infrastructure/concession-document-repository";
import { concessionDocumentTestingRepository } from "../../modules/concessions/features/concession-documents/tests/integration/concession-document-testing-repository";
import { ConcessionPublication } from "../../modules/concessions/features/concession-publication/domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../modules/concessions/features/concession-publication/domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../modules/concessions/features/concession-publication/domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../modules/concessions/features/concession-publication/domain/concession-publication-status";
import { concessionPublicationRepository } from "../../modules/concessions/features/concession-publication/infrastructure/concession-publication-repository";

// Fixtures for the public concession detail page, which reads across the
// concessions, concedent, organization and document modules at once. They live
// outside `src/modules` for the same reason the register's factory does: they
// span modules that may not import each other.

// An unpublished notice a concession may hold alongside its published award
// notice, which the partial unique index forbids a second award notice from
// being.
export {
    attachConcessionAmendmentNotice,
    attachConcessionSubcontractingContract,
    saveConcessionSubcontractingLists,
} from "../../modules/concessions/tests/integration/concession-initial-data-factory";
export {
    attachDraftConcessionAwardNotice,
    ConcessionSubjectType,
    createConcessionOfficer,
    createMigratedConcessionWithoutNotice,
    createOriginProcedure,
    createProcedureBornConcession,
    createRegisteredConcession,
    createRegisteredSpecialLawConcessionWithStaleBasicData,
    createSpecialLawConcession,
    forceOpenConcession,
    publishConcessionAwardNotice,
    type StaleSpecialLawBasicData,
} from "./public-concession-register-initial-data-factory";
export { ConcessionDocumentType, ConcessionStatus };

export type CreatedConcessionDocument = {
    readonly concessionDocumentId: string;
    readonly currentEntryId: string;
    readonly previousEntryId: string | null;
};

/**
 * A concession document with a real stored file behind it.
 *
 * Documents are attached and edited while a concession is still a draft — the
 * whole document surface is frozen once it opens — but a registry file only ever
 * shows documents of concessions that have opened. So the concession is put back
 * in draft for the duration and restored afterwards, which is the state the
 * fixture is arranging rather than a rule it is testing: the gate that forbids
 * the live edit has its own specs.
 */
export async function createConcessionDocument(options: {
    readonly concessionId: string;
    readonly type?: ConcessionDocumentType;
    readonly description?: string;
    readonly withSecondVersion?: boolean;
    readonly isDocumentPublic?: boolean;
    readonly isPreviousVersionPublic?: boolean;
    readonly isDeleted?: boolean;
}): Promise<CreatedConcessionDocument> {
    const firstVersion = await createPublicImageDocument({
        scopeId: options.concessionId,
    });

    const concession = await prisma.concession.findUniqueOrThrow({
        where: { id: options.concessionId },
        select: { law: true, status: true, terminatedOn: true },
    });

    const createResult = ConcessionDocument.create({
        concessionId: options.concessionId,
        law: concession.law,
        type: options.type ?? ConcessionDocumentType.ContractOriginal,
        description: options.description ?? "Концесионен договор",
        documentId: firstVersion.documentId,
    });
    expectSuccessResult(createResult);

    const concessionDocumentId = createResult.value.id;
    await executeInTransaction(() =>
        concessionDocumentRepository.save(createResult.value),
    );

    // The termination date must clear with the status: the schema states the
    // pair as a CHECK, so a terminated concession cannot sit in draft carrying
    // its date.
    await prisma.concession.update({
        where: { id: options.concessionId },
        data: { status: ConcessionStatus.Draft, terminatedOn: null },
    });

    if (options.withSecondVersion) {
        const secondVersion = await createPublicImageDocument({
            scopeId: options.concessionId,
        });
        const updateResult = await updateConcessionDocumentCurrentVersionAction(
            {
                concessionDocumentId,
                documentId: secondVersion.documentId,
            },
        );
        expectSuccessResult(updateResult);
    }

    const entries =
        await concessionDocumentTestingRepository.findEntriesByConcessionDocumentId(
            concessionDocumentId,
        );
    const currentEntry = entries.find((entry) => entry.activeUntil === null);
    const previousEntry = entries.find((entry) => entry.activeUntil !== null);

    if (!currentEntry) {
        throw new Error(
            `Expected concession document ${concessionDocumentId} to have a current version.`,
        );
    }

    if (options.isPreviousVersionPublic === false) {
        if (!previousEntry) {
            throw new Error(
                "Expected a previous version to hide; pass withSecondVersion.",
            );
        }

        await concessionDocumentTestingRepository.markEntryPrivate(
            previousEntry.id,
        );
    }

    if (options.isDocumentPublic === false) {
        await concessionDocumentTestingRepository.markDocumentPrivate(
            concessionDocumentId,
        );
    }

    if (options.isDeleted) {
        const deleteResult = await updateConcessionDocumentStatusAction({
            concessionDocumentId,
        });
        expectSuccessResult(deleteResult);
    }

    await prisma.concession.update({
        where: { id: options.concessionId },
        data: {
            status: concession.status,
            terminatedOn: concession.terminatedOn,
        },
    });

    return {
        concessionDocumentId,
        currentEntryId: currentEntry.id,
        previousEntryId: previousEntry?.id ?? null,
    };
}

/**
 * A published amendment notice, the second kind of notice a registry file lists.
 * It carries a real publication form, because the detail read model resolves the
 * notice's document through the form — `stampNoticeDocument` is what puts one
 * there.
 */
export async function publishConcessionAmendmentNotice(options: {
    readonly concessionId: string;
    readonly publishedAt: Date;
    readonly stateGazetteIssueNumber?: string;
    readonly stateGazetteIssueDate?: Date;
}): Promise<{
    readonly concessionPublicationId: string;
    readonly publicationFormId: string;
}> {
    const formResult = await publicationFormService.createForm({
        formKey: ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        seed: {},
    });
    expectSuccessResult(formResult);
    const publicationFormId = formResult.value.formId;

    const createResult = ConcessionPublication.create({
        concessionId: options.concessionId,
        publicationFormId,
        formKey: ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        kind: ConcessionPublicationKind.AmendmentNotice,
        law: ConcessionLaw.Zuchk,
    });
    expectSuccessResult(createResult);

    const publication = createResult.value;
    await executeInTransaction(() =>
        concessionPublicationRepository.create(publication),
    );

    publication.syncStatus(
        ConcessionPublicationStatus.Published,
        options.publishedAt,
    );
    await executeInTransaction(() =>
        concessionPublicationRepository.update(publication),
    );

    if (
        options.stateGazetteIssueNumber !== undefined ||
        options.stateGazetteIssueDate !== undefined
    ) {
        await prisma.concessionPublication.update({
            where: { id: publication.id },
            data: {
                stateGazetteIssueNumber:
                    options.stateGazetteIssueNumber ?? null,
                stateGazetteIssueDate: options.stateGazetteIssueDate ?? null,
            },
        });
    }

    return { concessionPublicationId: publication.id, publicationFormId };
}

/**
 * The stored notice document, which lands after the notice publishes: a worker
 * renders it and stamps the form. Until then the registry file lists the notice
 * without a download, which is what a fixture omitting this leaves behind.
 *
 * A notice whose link was created with a bare form id — as the register's
 * fixtures do, having no need of a form — is re-pointed at a real one here,
 * since the exported document hangs off the form rather than off the link.
 */
export async function stampNoticeDocument(options: {
    readonly concessionPublicationId: string;
}): Promise<{ readonly exportedDocumentId: string }> {
    const publication = await prisma.concessionPublication.findUniqueOrThrow({
        where: { id: options.concessionPublicationId },
        select: { publicationFormId: true, concessionId: true },
    });
    const { documentId } = await createPublicImageDocument({
        scopeId: publication.concessionId,
    });

    const existingForm = await prisma.publicationForm.findUnique({
        where: { id: publication.publicationFormId },
        select: { id: true },
    });

    if (existingForm) {
        await prisma.publicationForm.update({
            where: { id: existingForm.id },
            data: { exportedDocumentId: documentId },
        });

        return { exportedDocumentId: documentId };
    }

    const formResult = await publicationFormService.createForm({
        formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
        seed: {},
    });
    expectSuccessResult(formResult);

    await prisma.publicationForm.update({
        where: { id: formResult.value.formId },
        data: { exportedDocumentId: documentId },
    });
    await prisma.concessionPublication.update({
        where: { id: options.concessionPublicationId },
        data: { publicationFormId: formResult.value.formId },
    });

    return { exportedDocumentId: documentId };
}
