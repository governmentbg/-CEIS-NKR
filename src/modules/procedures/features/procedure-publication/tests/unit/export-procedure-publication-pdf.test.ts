import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    type PublicationFormBindingResolver,
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
    publicationFormService,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { exportProcedurePublicationPdf } from "../../application/export-procedure-publication-pdf/export-procedure-publication-pdf";
import * as procedureBindingResolver from "../../application/procedure-binding-resolver";
import * as corrigendumNoticeDocument from "../../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type CorrigendumNoticeSource,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

const procedurePublicationId = createUuid();
const publicationFormId = createUuid();
const procedure = { id: createUuid() } as unknown as Procedure;
const resolver = {} as PublicationFormBindingResolver;
const concessionNoticeTarget = {
    procedure,
    procedurePublicationId,
    publicationFormId,
    formKey: TedPublicationFormKey.ConcessionNotice,
    kind: ProcedurePublicationKind.ConcessionNotice,
};
const bgCorrigendumTarget = {
    procedure,
    procedurePublicationId,
    publicationFormId,
    formKey: BgPublicationFormKey.ProcedureOpeningNotice,
    kind: ProcedurePublicationKind.Corrigendum,
};
const corrigendumSource: CorrigendumNoticeSource = {
    id: procedurePublicationId,
    procedureId: procedure.id,
    publicationFormId,
    formKey: BgPublicationFormKey.ProcedureOpeningNotice,
    kind: ProcedurePublicationKind.Corrigendum,
    correctsPublicationId: createUuid(),
    publishedAt: null,
    amendmentDecisionId: null,
    corrigendumNoticeDocumentId: null,
};
const consolidatedExport = {
    kind: "preview" as const,
    fileName: "consolidated.pdf",
    contentBase64: "",
};

let exportPdfSpy: MockInstance<typeof publicationFormService.exportPdf>;
let findStatusSpy: MockInstance<
    typeof publicationFormReadOnlyRepository.findStatusById
>;
let findSourceSpy: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById
>;
let renderPreviewSpy: MockInstance<
    typeof corrigendumNoticeDocument.renderPreviewProcedureCorrigendumNotice
>;
let storeSpy: MockInstance<
    typeof corrigendumNoticeDocument.storeProcedureCorrigendumNoticeDocument
>;
let presignSpy: MockInstance<typeof documentService.createPresignedDownloadUrl>;

beforeEach(() => {
    vi.spyOn(
        procedureBindingResolver,
        "createProcedureBindingResolver",
    ).mockReturnValue(resolver);
    exportPdfSpy = vi
        .spyOn(publicationFormService, "exportPdf")
        .mockResolvedValue(success(consolidatedExport));
    findStatusSpy = vi
        .spyOn(publicationFormReadOnlyRepository, "findStatusById")
        .mockResolvedValue(PublicationFormStatus.Draft);
    findSourceSpy = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findCorrigendumNoticeSourceById",
        )
        .mockResolvedValue(corrigendumSource);
    renderPreviewSpy = vi
        .spyOn(
            corrigendumNoticeDocument,
            "renderPreviewProcedureCorrigendumNotice",
        )
        .mockResolvedValue(
            success({
                fileName: "Обявление за поправка.pdf",
                content: Buffer.from("notice"),
            }),
        );
    storeSpy = vi
        .spyOn(
            corrigendumNoticeDocument,
            "storeProcedureCorrigendumNoticeDocument",
        )
        .mockResolvedValue(
            success({
                fileName: "Обявление за поправка.pdf",
                documentId: createUuid(),
            }),
        );
    presignSpy = vi
        .spyOn(documentService, "createPresignedDownloadUrl")
        .mockResolvedValue(
            success({ url: "https://blob.example/notice.pdf" }) as Awaited<
                ReturnType<typeof documentService.createPresignedDownloadUrl>
            >,
        );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("exportProcedurePublicationPdf", () => {
    describe("success", () => {
        it("exports a concession notice through its form, resolved against the procedure's own bindings", async () => {
            // Act
            const result = await exportProcedurePublicationPdf(
                concessionNoticeTarget,
            );

            // Assert
            expectSuccessResult(result);
            expect(exportPdfSpy).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword: str.procedures.publication.formNames.tedCn19,
                resolver,
            });
            expect(renderPreviewSpy).not.toHaveBeenCalled();
        });

        it("exports the correction notice of a below-threshold corrigendum still being authored as a preview", async () => {
            // Act
            const result =
                await exportProcedurePublicationPdf(bgCorrigendumTarget);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                kind: "preview",
                fileName: "Обявление за поправка.pdf",
                contentBase64: Buffer.from("notice").toString("base64"),
            });
            expect(renderPreviewSpy).toHaveBeenCalledWith({
                procedure,
                corrigendum: corrigendumSource,
            });
            expect(exportPdfSpy).not.toHaveBeenCalled();
        });

        it("answers a published corrigendum with its stored correction notice", async () => {
            // Arrange
            const storedDocumentId = createUuid();
            findStatusSpy.mockResolvedValue(PublicationFormStatus.Published);
            findSourceSpy.mockResolvedValue({
                ...corrigendumSource,
                corrigendumNoticeDocumentId: storedDocumentId,
            });

            // Act
            const result =
                await exportProcedurePublicationPdf(bgCorrigendumTarget);

            // Assert
            expectSuccessResult(result);
            expect(result.value.kind).toBe("stored");
            expect(presignSpy).toHaveBeenCalledWith(storedDocumentId);
            expect(storeSpy).not.toHaveBeenCalled();
        });

        it("stores the correction notice of a published corrigendum that has none yet", async () => {
            // Arrange
            findStatusSpy.mockResolvedValue(PublicationFormStatus.Published);

            // Act
            const result =
                await exportProcedurePublicationPdf(bgCorrigendumTarget);

            // Assert
            expectSuccessResult(result);
            expect(storeSpy).toHaveBeenCalledWith(procedurePublicationId);
            expect(result.value.kind).toBe("stored");
        });

        it("exports the consolidated version of a below-threshold corrigendum through its form", async () => {
            // Act
            const result = await exportProcedurePublicationPdf(
                bgCorrigendumTarget,
                ProcedurePublicationDocumentVariant.Consolidated,
            );

            // Assert
            expectSuccessResult(result);
            expect(exportPdfSpy).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.procedures.publication.formNames
                        .bgp001CorrigendumConsolidated,
                resolver,
            });
            expect(renderPreviewSpy).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses the consolidated version of a publication that has none", async () => {
            // Act
            const result = await exportProcedurePublicationPdf(
                concessionNoticeTarget,
                ProcedurePublicationDocumentVariant.Consolidated,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(exportPdfSpy).not.toHaveBeenCalled();
        });

        it("reports a correction notice render that throws as an export service error", async () => {
            // Arrange
            renderPreviewSpy.mockRejectedValue(new Error("render failed"));

            // Act
            const result =
                await exportProcedurePublicationPdf(bgCorrigendumTarget);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.exportServiceError,
            );
        });
    });
});
