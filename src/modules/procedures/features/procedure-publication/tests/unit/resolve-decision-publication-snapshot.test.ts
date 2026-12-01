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
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    type PublicationFormBindingResolver,
    publicationFormService,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import * as procedureBindingResolver from "../../application/procedure-binding-resolver";
import * as corrigendumNoticeDocument from "../../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import {
    resolveAmendmentDecisionPublicationSnapshot,
    resolveOpeningDecisionPublicationSnapshot,
} from "../../application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type CorrigendumNoticeSource,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

const procedureId = createUuid();
const owningProcedureId = createUuid();
const publicationFormId = createUuid();
const corrigendumId = createUuid();
const resolver = {} as PublicationFormBindingResolver;
const documentation = {
    hasDocumentationChanges: true,
    documentationChanges: [
        {
            documentSectionReference: "Раздел II, т. 3",
            oldText: "стар текст",
            newText: "нов текст",
        },
    ],
};
const corrigendumSource: CorrigendumNoticeSource = {
    id: corrigendumId,
    procedureId,
    publicationFormId,
    formKey: BgPublicationFormKey.ProcedureOpeningNotice,
    kind: ProcedurePublicationKind.Corrigendum,
    correctsPublicationId: createUuid(),
    publishedAt: null,
    amendmentDecisionId: null,
    corrigendumNoticeDocumentId: null,
};
const renderedNotice = {
    fileName: "Обявление за поправка.pdf",
    content: Buffer.from("notice"),
};

let findByProcedureIdAndKindSpy: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findByProcedureIdAndKind
>;
let findCorrigendumSpy: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findCorrigendumByProcedureId
>;
let resolveSnapshotSpy: MockInstance<
    typeof publicationFormService.resolveSnapshot
>;
let renderPreviewSpy: MockInstance<
    typeof corrigendumNoticeDocument.renderPreviewProcedureCorrigendumNotice
>;
let bindingResolverSpy: MockInstance<
    typeof procedureBindingResolver.createProcedureBindingResolver
>;

function buildProcedure(isAboveEuropeanThreshold: boolean): Procedure {
    return {
        id: procedureId,
        isAboveEuropeanThreshold,
        publicationOwningProcedureId: owningProcedureId,
    } as unknown as Procedure;
}

beforeEach(() => {
    bindingResolverSpy = vi
        .spyOn(procedureBindingResolver, "createProcedureBindingResolver")
        .mockReturnValue(resolver);
    findByProcedureIdAndKindSpy = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findByProcedureIdAndKind",
        )
        .mockResolvedValue(null);
    findCorrigendumSpy = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findCorrigendumByProcedureId",
        )
        .mockResolvedValue({ id: corrigendumId, publicationFormId });
    vi.spyOn(
        procedurePublicationReadOnlyRepository,
        "findCorrigendumNoticeSourceById",
    ).mockResolvedValue(corrigendumSource);
    resolveSnapshotSpy = vi
        .spyOn(publicationFormService, "resolveSnapshot")
        .mockResolvedValue(
            success({
                kind: "stored",
                fileName: "notice.pdf",
                documentId: createUuid(),
            }),
        );
    renderPreviewSpy = vi
        .spyOn(
            corrigendumNoticeDocument,
            "renderPreviewProcedureCorrigendumNotice",
        )
        .mockResolvedValue(success(renderedNotice));
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("resolveOpeningDecisionPublicationSnapshot", () => {
    describe("success", () => {
        it("returns no snapshot when the procedure has no concession notice yet", async () => {
            // Act
            const result = await resolveOpeningDecisionPublicationSnapshot(
                buildProcedure(false),
            );

            // Assert
            expect(result).toEqual(success(null));
            expect(findByProcedureIdAndKindSpy).toHaveBeenCalledWith(
                procedureId,
                ProcedurePublicationKind.ConcessionNotice,
            );
            expect(resolveSnapshotSpy).not.toHaveBeenCalled();
        });
    });
});

describe("resolveAmendmentDecisionPublicationSnapshot", () => {
    describe("success", () => {
        it("resolves the corrigendum of an above-threshold amendment against the procedure's own bindings", async () => {
            // Arrange
            const procedure = buildProcedure(true);
            findByProcedureIdAndKindSpy.mockResolvedValue({
                publicationFormId,
                formKey: TedPublicationFormKey.ConcessionNotice,
                kind: ProcedurePublicationKind.Corrigendum,
            });

            // Act
            const result = await resolveAmendmentDecisionPublicationSnapshot(
                procedure,
                documentation,
            );

            // Assert
            expectSuccessResult(result);
            expect(findByProcedureIdAndKindSpy).toHaveBeenCalledWith(
                procedureId,
                ProcedurePublicationKind.Corrigendum,
            );
            expect(bindingResolverSpy).toHaveBeenCalledWith(procedure);
            expect(resolveSnapshotSpy).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.procedures.publication.formNames.tedCn19Corrigendum,
                resolver,
            });
            expect(renderPreviewSpy).not.toHaveBeenCalled();
        });

        it("renders the correction notice of a below-threshold amendment with the decision's documentation changes", async () => {
            // Arrange
            const procedure = buildProcedure(false);
            findByProcedureIdAndKindSpy.mockResolvedValue({
                publicationFormId: createUuid(),
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                kind: ProcedurePublicationKind.ConcessionNotice,
            });

            // Act
            const result = await resolveAmendmentDecisionPublicationSnapshot(
                procedure,
                documentation,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                kind: "rendered",
                ...renderedNotice,
            });
            expect(findCorrigendumSpy).toHaveBeenCalledWith(procedureId);
            expect(renderPreviewSpy).toHaveBeenCalledWith({
                procedure,
                corrigendum: corrigendumSource,
                documentation,
            });
            expect(resolveSnapshotSpy).not.toHaveBeenCalled();
        });

        it("returns no snapshot while a below-threshold amendment has no corrigendum", async () => {
            // Arrange
            findCorrigendumSpy.mockResolvedValue(null);

            // Act
            const result = await resolveAmendmentDecisionPublicationSnapshot(
                buildProcedure(false),
                documentation,
            );

            // Assert
            expect(result).toEqual(success(null));
            expect(renderPreviewSpy).not.toHaveBeenCalled();
        });

        it("keeps describing the original's notice for an amendment of a repeat procedure", async () => {
            // Arrange
            findByProcedureIdAndKindSpy.mockResolvedValue({
                publicationFormId,
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
                kind: ProcedurePublicationKind.ConcessionNotice,
            });

            // Act
            const result = await resolveAmendmentDecisionPublicationSnapshot(
                buildProcedure(false),
                documentation,
            );

            // Assert
            expectSuccessResult(result);
            expect(resolveSnapshotSpy).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword:
                    str.procedures.publication.formNames.repeatProcedureNotice,
                resolver: undefined,
            });
            expect(renderPreviewSpy).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("reports a correction notice render that throws", async () => {
            // Arrange
            renderPreviewSpy.mockRejectedValue(new Error("render failed"));

            // Act
            const result = await resolveAmendmentDecisionPublicationSnapshot(
                buildProcedure(false),
                documentation,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.exportServiceError,
            );
        });
    });
});
