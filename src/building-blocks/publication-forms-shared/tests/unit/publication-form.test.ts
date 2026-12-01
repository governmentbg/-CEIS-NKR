import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import type { PublicationFormAnswers } from "../../domain";
import { PublicationFormStatusChangedEvent } from "../../domain/domain-events";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const formKey = TedPublicationFormKey.ConcessionNotice;
const providerVersion = "1.14.0";
const publishedAt = new Date("2025-07-11T09:00:00.000Z");
const exportedDocumentId = "1d2c3b4a-5f6e-4d7c-8b9a-0f1e2d3c4b5a";

function emptyAnswers(): PublicationFormAnswers {
    return {
        formKey,
        providerVersion,
        values: {},
        repeatableInstances: {},
    };
}

function createDraft(): PublicationForm {
    const result = PublicationForm.create({
        formKey,
        kind: PublicationFormKind.EformsTed,
        providerVersion,
        answers: emptyAnswers(),
    });
    expectSuccessResult(result);

    return result.value;
}

function createReadyToSubmit(): PublicationForm {
    const form = createDraft();
    expectSuccessResult(form.markReadyToSubmit());

    return form;
}

function createPublished(): PublicationForm {
    const form = createDraft();
    expectSuccessResult(form.beginSubmitting());
    expectSuccessResult(form.markSubmitted());
    expectSuccessResult(form.markPublished(publishedAt));

    return form;
}

describe("PublicationForm.create", () => {
    describe("success", () => {
        it("creates a form in draft status", () => {
            // Act
            const result = PublicationForm.create({
                formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion,
                answers: emptyAnswers(),
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.status).toBe(PublicationFormStatus.Draft);
            expect(result.value.formKey).toBe(formKey);
        });

        it("stores the initial answers without leading or trailing whitespace", () => {
            // Arrange
            const trimmedValue = "EU FEDE";
            const answers: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: { "BT-5011-Contract#0": ` ${trimmedValue} ` },
            };

            // Act
            const result = PublicationForm.create({
                formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion,
                answers,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.answers.values["BT-5011-Contract#0"]).toBe(
                trimmedValue,
            );
        });
    });

    describe("failure", () => {
        it("rejects an invalid kind", () => {
            // Act
            const result = PublicationForm.create({
                formKey,
                kind: "not_a_kind" as PublicationFormKind,
                providerVersion,
                answers: emptyAnswers(),
            });

            // Assert
            expectFailureResult(result);
        });
    });
});

// The dedicated failure status is only reachable through a submitted notice
// that the publisher's validation refused, so tests arrange it the same way.
function createPublicationFailed(): PublicationForm {
    const form = createDraft();
    expectSuccessResult(form.beginSubmitting());
    expectSuccessResult(form.markSubmitted());
    expectSuccessResult(form.markPublicationFailed());

    return form;
}

describe("PublicationForm.beginSubmitting", () => {
    describe("success", () => {
        it("moves a draft form to submitting", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.beginSubmitting();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.Submitting);
        });

        it("moves a publication-failed form back to submitting", () => {
            // Arrange
            const form = createPublicationFailed();

            // Act
            const result = form.beginSubmitting();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.Submitting);
        });
    });

    describe("failure", () => {
        it("rejects a second in-flight submission", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.beginSubmitting();

            // Assert
            expectFailureResult(result);
        });

        it("rejects a form already handed to the publisher", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.beginSubmitting();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(form.status).toBe(PublicationFormStatus.Submitted);
        });
    });
});

describe("PublicationForm.updateAnswers", () => {
    describe("success", () => {
        it("replaces the answers while the form is a draft", () => {
            // Arrange
            const form = createDraft();
            const nextAnswers: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: { "BT-88-Procedure#0": "text" },
            };

            // Act
            const result = form.updateAnswers(nextAnswers);

            // Assert
            expectSuccessResult(result);
            expect(form.answers.values["BT-88-Procedure#0"]).toBe("text");
        });

        it("demotes a ready-to-submit form and emits PublicationFormStatusChangedEvent when the answers change", () => {
            // Arrange
            const form = createReadyToSubmit();
            const changedAnswers: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: { "BT-88-Procedure#0": "changed" },
            };

            // Act
            const result = form.updateAnswers(changedAnswers);

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.Draft);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                PublicationFormStatusChangedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.Draft,
                previousStatus: PublicationFormStatus.ReadyToSubmit,
                publishedAt: null,
            });
        });

        it("keeps the ready-to-submit checkpoint when the answers are unchanged", () => {
            // Arrange
            const form = createReadyToSubmit();

            // Act
            const result = form.updateAnswers(emptyAnswers());

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(0);
        });

        it("stores the answers without leading or trailing whitespace", () => {
            // Arrange
            const form = createDraft();
            const trimmedValue = "EU FEDE";
            const trimmedMultiValue = ["45000000", "50000000"];
            const nextAnswers: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: {
                    "BT-5011-Contract#0": ` ${trimmedValue}\n`,
                    "BT-262-Procedure#0": trimmedMultiValue.map(
                        (item) => ` ${item} `,
                    ),
                },
            };

            // Act
            const result = form.updateAnswers(nextAnswers);

            // Assert
            expectSuccessResult(result);
            expect(form.answers.values["BT-5011-Contract#0"]).toBe(
                trimmedValue,
            );
            expect(form.answers.values["BT-262-Procedure#0"]).toEqual(
                trimmedMultiValue,
            );
        });

        it("keeps the ready-to-submit checkpoint when the answers differ only by leading or trailing whitespace", () => {
            // Arrange
            const trimmedValue = "EU FEDE";
            const form = createDraft();
            expectSuccessResult(
                form.updateAnswers({
                    ...emptyAnswers(),
                    values: { "BT-5011-Contract#0": trimmedValue },
                }),
            );
            expectSuccessResult(form.markReadyToSubmit());

            // Act
            const result = form.updateAnswers({
                ...emptyAnswers(),
                values: { "BT-5011-Contract#0": ` ${trimmedValue} ` },
            });

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(0);
        });

        it("replaces the answers of a publication-failed form and keeps the failure status", () => {
            // Arrange
            const form = createPublicationFailed();
            const changedAnswers: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: { "BT-88-Procedure#0": "fixed" },
            };

            // Act
            const result = form.updateAnswers(changedAnswers);

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.PublicationFailed);
            expect(form.answers.values["BT-88-Procedure#0"]).toBe("fixed");
            expect(result.value.domainEvents).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects edits once the form is published", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();
            form.markPublished(publishedAt);

            // Act
            const result = form.updateAnswers(emptyAnswers());

            // Assert
            expectFailureResult(result);
        });

        it("rejects edits of a migrated form whatever its status", () => {
            // Arrange
            const form = new PublicationForm({
                id: "0199f1a2-7b3c-7d4e-8f5a-6b7c8d9e0f1a",
                formKey,
                kind: PublicationFormKind.EformsTed,
                providerVersion,
                status: PublicationFormStatus.Draft,
                answers: emptyAnswers(),
                exportedDocumentId: null,
                correctedNoticeVersionIdentifier: null,
                isMigrated: true,
            });

            // Act
            const result = form.updateAnswers(emptyAnswers());

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notEditable,
            );
        });
    });
});

describe("PublicationForm.markReadyToSubmit", () => {
    describe("success", () => {
        it("promotes a draft form to the ready-to-submit checkpoint and emits PublicationFormStatusChangedEvent", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.markReadyToSubmit();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                PublicationFormStatusChangedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.ReadyToSubmit,
                previousStatus: PublicationFormStatus.Draft,
                publishedAt: null,
            });
        });

        it("promotes a publication-failed form to the ready-to-submit checkpoint", () => {
            // Arrange
            const form = createPublicationFailed();

            // Act
            const result = form.markReadyToSubmit();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.ReadyToSubmit,
                previousStatus: PublicationFormStatus.PublicationFailed,
                publishedAt: null,
            });
        });

        it("keeps an existing checkpoint without emitting events", () => {
            // Arrange
            const form = createReadyToSubmit();

            // Act
            const result = form.markReadyToSubmit();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects a submitting form", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.markReadyToSubmit();

            // Assert
            expectFailureResult(result);
        });

        it("rejects a published form", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();
            form.markPublished(publishedAt);

            // Act
            const result = form.markReadyToSubmit();

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationForm.returnToReadyToSubmit", () => {
    describe("success", () => {
        it("returns a submitting form to the ready-to-submit checkpoint and emits PublicationFormStatusChangedEvent", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.returnToReadyToSubmit();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.ReadyToSubmit,
                previousStatus: PublicationFormStatus.Submitting,
                publishedAt: null,
            });
        });

        it("reopens a submitted form whose notice was refused publication", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.returnToReadyToSubmit();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.ReadyToSubmit,
                previousStatus: PublicationFormStatus.Submitted,
                publishedAt: null,
            });
        });
    });

    describe("failure", () => {
        it("rejects a draft form", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.returnToReadyToSubmit();

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationForm.markSubmitted", () => {
    describe("success", () => {
        it("moves a submitting form to submitted", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.markSubmitted();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.Submitted);
        });
    });

    describe("failure", () => {
        it("rejects a draft form", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.markSubmitted();

            // Assert
            expectFailureResult(result);
        });

        it("rejects a ready-to-submit form", () => {
            // Arrange
            const form = createReadyToSubmit();

            // Act
            const result = form.markSubmitted();

            // Assert
            expectFailureResult(result);
        });

        it("rejects edits once the form is submitted", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.updateAnswers(emptyAnswers());

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationForm.markPublished", () => {
    describe("success", () => {
        it("publishes a submitted form and emits PublicationFormStatusChangedEvent", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.markPublished(publishedAt);

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.Published);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                PublicationFormStatusChangedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.Published,
                previousStatus: PublicationFormStatus.Submitted,
                publishedAt: publishedAt.toISOString(),
            });
        });
    });

    describe("failure", () => {
        it("rejects publishing a form that was not handed to the publisher", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.markPublished(publishedAt);

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationForm.markPublicationFailed", () => {
    describe("success", () => {
        it("moves a submitted form to publication-failed and emits PublicationFormStatusChangedEvent", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.markPublicationFailed();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.PublicationFailed);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                PublicationFormStatusChangedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.PublicationFailed,
                previousStatus: PublicationFormStatus.Submitted,
                publishedAt: null,
            });
        });
    });

    describe("failure", () => {
        it("rejects a form that was not handed to the publisher", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();

            // Act
            const result = form.markPublicationFailed();

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationForm.attachExportedDocument", () => {
    describe("success", () => {
        it("attaches the published notice document to a published form", () => {
            // Arrange
            const form = createPublished();

            // Act
            const result = form.attachExportedDocument(exportedDocumentId);

            // Assert
            expectSuccessResult(result);
            expect(form.exportedDocumentId).toBe(exportedDocumentId);
        });
    });

    describe("failure", () => {
        it("rejects attaching a document to a form that is not published", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.attachExportedDocument(exportedDocumentId);

            // Assert
            expectFailureResult(result);
            expect(form.exportedDocumentId).toBeNull();
        });

        it("rejects replacing the document a published form already carries", () => {
            // Arrange
            const form = createPublished();
            form.attachExportedDocument(exportedDocumentId);

            // Act
            const result = form.attachExportedDocument(
                "9f8e7d6c-5b4a-4392-8172-6f5e4d3c2b1a",
            );

            // Assert
            expectFailureResult(result);
            expect(form.exportedDocumentId).toBe(exportedDocumentId);
        });
    });
});

describe("PublicationForm.withdraw", () => {
    describe("success", () => {
        it("reopens a submitted form and emits a withdrawn PublicationFormStatusChangedEvent", () => {
            // Arrange
            const form = createDraft();
            form.beginSubmitting();
            form.markSubmitted();

            // Act
            const result = form.withdraw();

            // Assert
            expectSuccessResult(result);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                publicationFormId: form.id,
                status: PublicationFormStatus.ReadyToSubmit,
                previousStatus: PublicationFormStatus.Submitted,
                publishedAt: null,
                isWithdrawn: true,
            });
        });
    });

    describe("failure", () => {
        it("rejects a form that was not handed to the publisher", () => {
            // Arrange
            const form = createDraft();

            // Act
            const result = form.withdraw();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(form.status).toBe(PublicationFormStatus.Draft);
        });
    });
});
