import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as localization from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    type PublicationFormAnswers,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as procedureFeature from "../../../procedure";
import { Procedure } from "../../../procedure/domain/procedure";
import {
    buildPreviewProcedureCorrigendumNotice,
    buildPublishedProcedureCorrigendumNotice,
} from "../../application/procedure-corrigendum-notice/build-procedure-corrigendum-notice";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type CorrigendumNoticeSource,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const correctedPublicationId = createUuid();
const correctedPublicationFormId = createUuid();
const importedConcessionName = "Concession as the legacy notice named it";
const correctedConcessionName = "Concession as the correction names it";

function answersNaming(concessionName: string): PublicationFormAnswers {
    return {
        formKey,
        providerVersion,
        values: { "concessionName#0": concessionName },
        repeatableInstances: {},
    };
}

const corrigendumAnswers = answersNaming(correctedConcessionName);
const migratedAnswers = answersNaming(importedConcessionName);

function buildProcedure(): Procedure {
    const created = Procedure.create({
        concedentOrganizationId: createUuid(),
        concessionName: correctedConcessionName,
        isAboveEuropeanThreshold: false,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
    });
    expectSuccessResult(created);

    return created.value.procedure;
}

function corrigendumCorrecting(
    correctsPublicationId: string | null,
): CorrigendumNoticeSource {
    return {
        id: createUuid(),
        procedureId: createUuid(),
        publicationFormId: createUuid(),
        formKey,
        kind: ProcedurePublicationKind.Corrigendum,
        correctsPublicationId,
        publishedAt: new Date("2026-11-02T10:00:00.000Z"),
        amendmentDecisionId: null,
        corrigendumNoticeDocumentId: null,
    };
}

let getCorrectionBaselineAnswersSpy: MockInstance<
    typeof publicationFormService.getCorrectionBaselineAnswers
>;

beforeEach(() => {
    vi.spyOn(localization, "getTranslator").mockResolvedValue(
        (keyword: string) => keyword,
    );
    vi.spyOn(publicationFormService, "resolveCurrentAnswers").mockResolvedValue(
        corrigendumAnswers,
    );
    vi.spyOn(publicationFormService, "getPublishedAnswers").mockResolvedValue({
        answers: corrigendumAnswers,
        providerVersion,
    });
    getCorrectionBaselineAnswersSpy = vi
        .spyOn(publicationFormService, "getCorrectionBaselineAnswers")
        .mockResolvedValue(migratedAnswers);
    vi.spyOn(
        procedurePublicationReadOnlyRepository,
        "findById",
    ).mockResolvedValue({
        id: correctedPublicationId,
        procedureId: createUuid(),
        publicationFormId: correctedPublicationFormId,
        formKey,
        kind: ProcedurePublicationKind.ConcessionNotice,
        publicationNumber: null,
    });
    vi.spyOn(
        procedurePublicationReadOnlyRepository,
        "findPublishedByProcedureId",
    ).mockResolvedValue([]);
    vi.spyOn(procedureFeature, "getProcedureBasicData").mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("buildPublishedProcedureCorrigendumNotice", () => {
    describe("success", () => {
        it("lists the changes against the imported answers of a migrated corrected notice", async () => {
            // Arrange
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(correctedPublicationId),
                documentation: null,
            };

            // Act
            const result =
                await buildPublishedProcedureCorrigendumNotice(input);

            // Assert
            expectSuccessResult(result);
            expect(getCorrectionBaselineAnswersSpy).toHaveBeenCalledWith(
                correctedPublicationFormId,
            );
            expect(result.value.noticeChanges).toEqual([
                expect.objectContaining({
                    oldValue: importedConcessionName,
                    newValue: correctedConcessionName,
                }),
            ]);
        });

        it("lists no changes for a corrigendum that corrects no registry publication", async () => {
            // Arrange
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(null),
                documentation: null,
            };

            // Act
            const result =
                await buildPublishedProcedureCorrigendumNotice(input);

            // Assert
            expectSuccessResult(result);
            expect(getCorrectionBaselineAnswersSpy).not.toHaveBeenCalled();
            expect(result.value.noticeChanges).toEqual([]);
        });
    });

    describe("failure", () => {
        it("refuses a corrected publication whose answers cannot be read rather than listing no changes", async () => {
            // Arrange
            getCorrectionBaselineAnswersSpy.mockResolvedValue(null);
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(correctedPublicationId),
                documentation: null,
            };

            // Act
            const result =
                await buildPublishedProcedureCorrigendumNotice(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.publishedNoticeUnavailable,
            );
        });

        it("refuses a corrected publication that no longer exists", async () => {
            // Arrange
            vi.spyOn(
                procedurePublicationReadOnlyRepository,
                "findById",
            ).mockResolvedValue(null);
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(correctedPublicationId),
                documentation: null,
            };

            // Act
            const result =
                await buildPublishedProcedureCorrigendumNotice(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("buildPreviewProcedureCorrigendumNotice", () => {
    describe("success", () => {
        it("previews the changes against the imported answers of a migrated corrected notice", async () => {
            // Arrange
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(correctedPublicationId),
                documentation: null,
            };

            // Act
            const result = await buildPreviewProcedureCorrigendumNotice(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.noticeChanges).toEqual([
                expect.objectContaining({
                    oldValue: importedConcessionName,
                    newValue: correctedConcessionName,
                }),
            ]);
        });
    });

    describe("failure", () => {
        it("refuses to preview against a corrected publication whose answers cannot be read", async () => {
            // Arrange
            getCorrectionBaselineAnswersSpy.mockResolvedValue(null);
            const input = {
                procedure: buildProcedure(),
                corrigendum: corrigendumCorrecting(correctedPublicationId),
                documentation: null,
            };

            // Act
            const result = await buildPreviewProcedureCorrigendumNotice(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.publishedNoticeUnavailable,
            );
        });
    });
});
