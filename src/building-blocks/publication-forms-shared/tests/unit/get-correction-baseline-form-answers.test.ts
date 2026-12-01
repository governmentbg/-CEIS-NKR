import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { getCorrectionBaselineFormAnswers } from "../../application/export/resolve-form-answers";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import {
    type PublicationFormView,
    publicationFormReadOnlyRepository,
} from "../../infrastructure/publication-form-read-only-repository";
import { publicationFormSubmissionReadOnlyRepository } from "../../infrastructure/publication-form-submission-read-only-repository";

const publicationFormId = "0195f3a2-6c1e-7a4b-9c2d-3e4f5a6b7c8d";

const submittedAnswers: PublicationFormAnswers = {
    formKey: "bg:bgp001",
    providerVersion: "v1",
    values: { "concessionName#0": "Submitted name" },
    repeatableInstances: {},
};

const formAnswers: PublicationFormAnswers = {
    formKey: "bg:bgp001",
    providerVersion: "v1",
    values: { "concessionName#0": "Imported name" },
    repeatableInstances: {},
};

function publishedForm(isMigrated: boolean): PublicationFormView {
    return {
        id: publicationFormId,
        formKey: "bg:bgp001",
        kind: PublicationFormKind.BgNational,
        providerVersion: "v1",
        status: PublicationFormStatus.Published,
        answers: formAnswers,
        exportedDocumentId: null,
        isMigrated,
    };
}

let findArtifactSpy: MockInstance<
    typeof publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact
>;
let findFormSpy: MockInstance<
    typeof publicationFormReadOnlyRepository.findById
>;

beforeEach(() => {
    findArtifactSpy = vi
        .spyOn(
            publicationFormSubmissionReadOnlyRepository,
            "findPublishedNoticeArtifact",
        )
        .mockResolvedValue(null);
    findFormSpy = vi
        .spyOn(publicationFormReadOnlyRepository, "findById")
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getCorrectionBaselineFormAnswers", () => {
    describe("success", () => {
        it("returns the submitted answers of a form published in the registry", async () => {
            // Arrange
            findArtifactSpy.mockResolvedValue({
                providerVersion: "v1",
                serializedOutput: null,
                submittedAnswers,
            });
            findFormSpy.mockResolvedValue(publishedForm(false));

            // Act
            const answers =
                await getCorrectionBaselineFormAnswers(publicationFormId);

            // Assert
            expect(findArtifactSpy).toHaveBeenCalledWith(publicationFormId);
            expect(answers).toEqual(submittedAnswers);
        });

        it("returns the imported answers of a migrated form, which has no submission", async () => {
            // Arrange
            findFormSpy.mockResolvedValue(publishedForm(true));

            // Act
            const answers =
                await getCorrectionBaselineFormAnswers(publicationFormId);

            // Assert
            expect(findFormSpy).toHaveBeenCalledWith(publicationFormId);
            expect(answers).toEqual(formAnswers);
        });

        it("returns null for a registry form without a published submission", async () => {
            // Arrange
            findFormSpy.mockResolvedValue(publishedForm(false));

            // Act
            const answers =
                await getCorrectionBaselineFormAnswers(publicationFormId);

            // Assert
            expect(answers).toBeNull();
        });

        it("returns null for a form that does not exist", async () => {
            // Arrange
            findFormSpy.mockResolvedValue(null);

            // Act
            const answers =
                await getCorrectionBaselineFormAnswers(publicationFormId);

            // Assert
            expect(answers).toBeNull();
        });
    });
});
