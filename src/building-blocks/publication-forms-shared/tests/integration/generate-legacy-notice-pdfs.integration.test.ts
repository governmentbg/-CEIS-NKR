import { beforeEach, describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { findSeededSystemAdministrator } from "@/tests/integration/test-repository";

import { prisma } from "../../../infrastructure/database";
import {
    generateLegacyNoticePdfs,
    type LegacyCorrigenda,
} from "../../application/legacy-notice-pdf/generate-legacy-notice-pdfs";
import { publicationFormService } from "../../application/publication-form-service";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import { publicationFormTestingRepository } from "./publication-form-testing-repository";

const concessionName = "Концесия за ползване на язовир";
const nationalNoticeXml = `<?xml version="1.0" encoding="utf-16"?>
<ConcessionaireProcedure><ConcessionName>${concessionName}</ConcessionName></ConcessionaireProcedure>`;
const unknownNoticeXml = "<Unknown/>";
const nationalNoticeFileName =
    "ОБЯВЛЕНИЕ ЗА ОТКРИВАНЕ НА ПРОЦЕДУРА ЗА ВЪЗЛАГАНЕ НА КОНЦЕСИЯ.pdf";
const corrigendumXml =
    "<ConcessionaireProcedure><Corrections/><FileCorrections/></ConcessionaireProcedure>";
const correctionNoticeFileName = "Обявление за поправка.pdf";
const consolidatedVersionFileName =
    "Консолидирана версия на обявление за поправка.pdf";
const noCorrigenda: LegacyCorrigenda = {
    findReferences: () => Promise.resolve([]),
    attachCorrectionNotice: () => Promise.resolve(false),
};

function corrigendaOf(
    corrigendumFormId: string,
    attachCorrectionNotice: LegacyCorrigenda["attachCorrectionNotice"],
): LegacyCorrigenda {
    return {
        findReferences: (formIds) =>
            Promise.resolve(
                formIds
                    .filter((id) => id === corrigendumFormId)
                    .map((publicationFormId) => ({
                        publicationFormId,
                        lotId: "122-302/30.01.2024",
                        noticeStateGazetteIssueNumber: "8",
                        noticeStateGazetteIssueDate: new Date(
                            "2024-01-26T00:00:00.000Z",
                        ),
                        correctionNoticeFileName,
                        consolidatedVersionFileName,
                    })),
            ),
        attachCorrectionNotice,
    };
}

let actorUserId: string;

async function createFormId(): Promise<string> {
    await signInAsSeededSystemAdministrator();
    const createResult = await publicationFormService.createForm({
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        seed: {},
    });
    expectSuccessResult(createResult);

    return createResult.value.formId;
}

async function createMigratedNotice(
    legacyNoticeXml = nationalNoticeXml,
): Promise<string> {
    const formId = await createFormId();
    await publicationFormTestingRepository.stampMigratedPublishedNotice(
        formId,
        { legacyNoticeXml, legacyNoticeCurrency: "BGN" },
    );

    return formId;
}

async function findExportedDocument(formId: string) {
    const form = await publicationFormTestingRepository.findById(formId);

    return form?.exportedDocumentId
        ? prisma.document.findUnique({ where: { id: form.exportedDocumentId } })
        : null;
}

beforeEach(async () => {
    actorUserId = (await findSeededSystemAdministrator()).id;
});

describe("generateLegacyNoticePdfs", () => {
    describe("success", () => {
        it("links a PDF scoped to each migrated published notice through its exported document", async () => {
            // Arrange
            const formId = await createMigratedNotice();

            // Act
            await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            const document = await findExportedDocument(formId);
            expect(document).toMatchObject({
                scopeId: formId,
                contentType: "application/pdf",
                name: nationalNoticeFileName,
                createdByUserId: actorUserId,
            });
        });

        it("leaves out a migrated draft and a published form the registry itself owns", async () => {
            // Arrange
            const migratedDraftId = await createFormId();
            await publicationFormTestingRepository.stampLegacyNotice(
                migratedDraftId,
                {
                    legacyNoticeXml: nationalNoticeXml,
                    legacyNoticeCurrency: "BGN",
                },
            );
            const registryFormId = await createMigratedNotice();
            await prisma.publicationForm.update({
                where: { id: registryFormId },
                data: { isMigrated: false },
            });

            // Act
            await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            expect(await findExportedDocument(migratedDraftId)).toBeNull();
            expect(await findExportedDocument(registryFormId)).toBeNull();
        });

        it("links a corrigendum's consolidated version through its exported document and hands its correction notice to the publishing module", async () => {
            // Arrange
            const formId = await createMigratedNotice(corrigendumXml);
            const attached: { formId: string; documentId: string }[] = [];

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: corrigendaOf(
                    formId,
                    (publicationFormId, documentId) => {
                        attached.push({
                            formId: publicationFormId,
                            documentId,
                        });
                        return Promise.resolve(true);
                    },
                ),
            });

            // Assert
            const consolidated = await findExportedDocument(formId);
            expect(consolidated?.name).toBe(consolidatedVersionFileName);
            expect(attached).toEqual([
                { formId, documentId: expect.any(String) },
            ]);
            const correctionNotice = await prisma.document.findUnique({
                where: { id: attached[0]?.documentId },
            });
            expect(correctionNotice).toMatchObject({
                scopeId: formId,
                contentType: "application/pdf",
                name: correctionNoticeFileName,
            });
            expect(run.failedFormCount).toBe(0);
        });

        it("renders nothing for a form that already has its PDF", async () => {
            // Arrange
            const formId = await createMigratedNotice();
            await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });
            const first = await findExportedDocument(formId);

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            expect((await findExportedDocument(formId))?.id).toBe(first?.id);
            expect(
                await prisma.document.count({ where: { scopeId: formId } }),
            ).toBe(1);
            expect(run.reportRows).not.toContainEqual(
                expect.objectContaining({ subject: formId }),
            );
        });

        it("leaves no document or link for a failing form while the others get theirs", async () => {
            // Arrange
            const failingFormId = await createMigratedNotice(unknownNoticeXml);
            const succeedingFormId = await createMigratedNotice();

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            expect(await findExportedDocument(failingFormId)).toBeNull();
            expect(
                await prisma.document.count({
                    where: { scopeId: failingFormId },
                }),
            ).toBe(0);
            expect(await findExportedDocument(succeedingFormId)).not.toBeNull();
            expect(run.reportRows).toContainEqual(
                expect.objectContaining({
                    section: "failed",
                    subject: failingFormId,
                }),
            );
            expect(run.failedFormCount).toBeGreaterThan(0);
        });

        it("leaves neither document of a corrigendum whose correction notice the publishing module refuses", async () => {
            // Arrange
            const formId = await createMigratedNotice(corrigendumXml);

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: corrigendaOf(formId, () => Promise.resolve(false)),
            });

            // Assert
            expect(await findExportedDocument(formId)).toBeNull();
            expect(
                await prisma.document.count({ where: { scopeId: formId } }),
            ).toBe(0);
            expect(run.reportRows).toContainEqual(
                expect.objectContaining({ section: "failed", subject: formId }),
            );
        });

        it("reports every path of a failing form its layout does not account for", async () => {
            // Arrange
            const formId = await createMigratedNotice(
                "<ConcessionaireProcedure><Unexpected><Value>1</Value></Unexpected></ConcessionaireProcedure>",
            );

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            expect(run.reportRows).toContainEqual({
                section: "unmapped-path",
                subject: formId,
                detail: "Unexpected/Value",
                count: null,
            });
            expect(await findExportedDocument(formId)).toBeNull();
        });

        it("lists a notice published in euro for review", async () => {
            // Arrange
            const formId = await createFormId();
            await publicationFormTestingRepository.stampMigratedPublishedNotice(
                formId,
                {
                    legacyNoticeXml: nationalNoticeXml,
                    legacyNoticeCurrency: "EUR",
                },
            );

            // Act
            const run = await generateLegacyNoticePdfs({
                actorUserId,
                corrigenda: noCorrigenda,
            });

            // Assert
            expect(run.reportRows).toContainEqual({
                section: "eur-notice-review",
                subject: formId,
                detail: null,
                count: null,
            });
        });
    });
});
