import { describe, expect, it } from "vitest";

import {
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    type PublicationStepLabels,
    stepStateBadgeVariant,
    stepStateKeyword,
    toPublicationFormOutcome,
    toStepOutcome,
} from "../../publication-step-rows";

const t: Translator = (keyword) => keyword;

const contractNameKeyword = str.concessions.errors.notFound;
const contractDateKeyword = str.concessions.errors.notAnAmendment;
const documentTypeKeyword = str.concessions.errors.amendmentAlreadyExists;
const requiredKeyword = str.concessions.errors.notInDraftStatus;

const labels: PublicationStepLabels = {
    basicDataFieldLabels: {
        concessionName: contractNameKeyword,
        "contract.signedOn": contractDateKeyword,
    },
    findDocumentTypeLabel: (value) =>
        value === "ContractOriginal" ? documentTypeKeyword : undefined,
};

const copy = {
    formNotValidated: str.concessions.errors.notFound,
    formValidated: str.concessions.errors.notAnAmendment,
};

function failureWith(
    issues: readonly {
        path: readonly (string | number)[];
        messageKeyword: string;
    }[],
    messageKeyword: string = requiredKeyword,
) {
    return failure({
        kind: failureKind.validation,
        messageKeyword,
        issues,
    } as never);
}

describe("toStepOutcome", () => {
    describe("success", () => {
        it("reports a step whose validation passed as ready with no message or issues", () => {
            // Arrange
            const result = success();

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome).toEqual({
                state: "ready",
                message: null,
                issues: [],
            });
        });

        it("names each offending field once with its basic-data label", () => {
            // Arrange
            const result = failureWith([
                { path: ["concessionName"], messageKeyword: requiredKeyword },
                { path: ["concessionName"], messageKeyword: requiredKeyword },
                {
                    path: ["contract", "signedOn"],
                    messageKeyword: requiredKeyword,
                },
            ]);

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome.state).toBe("incomplete");
            expect(outcome.message).toBeNull();
            expect(outcome.issues).toEqual([
                { field: "concessionName", label: contractNameKeyword },
                { field: "contract.signedOn", label: contractDateKeyword },
            ]);
        });

        it("labels a missing document by its document type", () => {
            // Arrange
            const result = failureWith([
                {
                    path: ["type", "ContractOriginal"],
                    messageKeyword: requiredKeyword,
                },
            ]);

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome.issues).toEqual([
                { field: "type.ContractOriginal", label: documentTypeKeyword },
            ]);
        });

        it("labels a nested field by its root field when neither the full path nor a document type matches", () => {
            // Arrange
            const result = failureWith([
                {
                    path: ["concessionName", "trim"],
                    messageKeyword: requiredKeyword,
                },
            ]);

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome.issues).toEqual([
                { field: "concessionName.trim", label: contractNameKeyword },
            ]);
        });

        it("falls back to the field path when no label is known for it", () => {
            // Arrange
            const result = failureWith([
                {
                    path: ["unlabelled", "field"],
                    messageKeyword: requiredKeyword,
                },
            ]);

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome.issues).toEqual([
                { field: "unlabelled.field", label: "unlabelled.field" },
            ]);
        });

        it("skips an issue that has no path", () => {
            // Arrange
            const result = failureWith([
                { path: [], messageKeyword: requiredKeyword },
            ]);

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome.issues).toEqual([]);
            expect(outcome.message).toBe(requiredKeyword);
        });

        it("shows the error's own message when the failure carries no field issues", () => {
            // Arrange
            const result = failure({
                kind: failureKind.state,
                messageKeyword: contractNameKeyword,
            });

            // Act
            const outcome = toStepOutcome(result, labels, t);

            // Assert
            expect(outcome).toEqual({
                state: "incomplete",
                message: contractNameKeyword,
                issues: [],
            });
        });
    });
});

describe("toPublicationFormOutcome", () => {
    describe("success", () => {
        it("reports a form that is missing as the step's own failure", () => {
            // Arrange
            const result = failure({
                kind: failureKind.notFound,
                messageKeyword: contractNameKeyword,
            });

            // Act
            const outcome = toPublicationFormOutcome(result, labels, copy, t);

            // Assert
            expect(outcome).toEqual({
                state: "incomplete",
                message: contractNameKeyword,
                issues: [],
            });
        });

        it("asks the operator to validate a form whose checkpoint was not reached", () => {
            // Arrange
            const result = success({
                readyToSubmit: failure({
                    kind: failureKind.state,
                    messageKeyword: requiredKeyword,
                }),
            });

            // Act
            const outcome = toPublicationFormOutcome(result, labels, copy, t);

            // Assert
            expect(outcome).toEqual({
                state: "incomplete",
                message: copy.formNotValidated,
                issues: [],
            });
        });

        it("reports a validated form as ready with the validated message", () => {
            // Arrange
            const result = success({ readyToSubmit: success() });

            // Act
            const outcome = toPublicationFormOutcome(result, labels, copy, t);

            // Assert
            expect(outcome).toEqual({
                state: "ready",
                message: copy.formValidated,
                issues: [],
            });
        });
    });
});

describe("stepStateKeyword", () => {
    describe("success", () => {
        it("returns the ready keyword for a ready step", () => {
            // Arrange
            const state = "ready";

            // Act
            const keyword: Keyword = stepStateKeyword(state);

            // Assert
            expect(keyword).toBe(str.publicationStep.stepReady);
        });

        it("returns the incomplete keyword for an incomplete step", () => {
            // Arrange
            const state = "incomplete";

            // Act
            const keyword = stepStateKeyword(state);

            // Assert
            expect(keyword).toBe(str.publicationStep.stepIncomplete);
        });

        it("returns the unavailable keyword for an unavailable step", () => {
            // Arrange
            const state = "unavailable";

            // Act
            const keyword = stepStateKeyword(state);

            // Assert
            expect(keyword).toBe(str.publicationStep.stepUnavailable);
        });
    });
});

describe("stepStateBadgeVariant", () => {
    describe("success", () => {
        it("renders a ready step as a success badge", () => {
            // Arrange
            const state = "ready";

            // Act
            const variant = stepStateBadgeVariant(state);

            // Assert
            expect(variant).toBe("success");
        });

        it("renders an incomplete step as a destructive badge", () => {
            // Arrange
            const state = "incomplete";

            // Act
            const variant = stepStateBadgeVariant(state);

            // Assert
            expect(variant).toBe("destructive");
        });

        it("renders an unavailable step as a secondary badge", () => {
            // Arrange
            const state = "unavailable";

            // Act
            const variant = stepStateBadgeVariant(state);

            // Assert
            expect(variant).toBe("secondary");
        });
    });
});
