import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import {
    answerKey,
    BgPublicationFormKey,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared/domain";
import { useFormPages } from "../../use-form-pages";

const providerVersion = "v1";
const firstNodeId = "otherRelevantInformation";
const secondNodeId = "stateGazetteSubmissionDate";
const unknownNodeId = "nodeOutsideTheForm";

function schema(): PublicationFormSchema {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        sections: [
            {
                id: "1",
                label: "Section",
                repeatable: false,
                children: [
                    { kind: "node", nodeId: firstNodeId },
                    { kind: "node", nodeId: secondNodeId },
                ],
            },
        ],
        nodes: {
            [firstNodeId]: {
                id: firstNodeId,
                fieldType: "text",
                label: "Other information",
                repeatable: false,
                readOnly: false,
                constraints: { required: true },
            },
            [secondNodeId]: {
                id: secondNodeId,
                fieldType: "date",
                label: "State gazette date",
                repeatable: false,
                readOnly: false,
                constraints: { required: true },
            },
        },
    };
}

function validationError(
    issuePaths: readonly (readonly (string | number)[])[],
): ResultError {
    return {
        kind: failureKind.validation,
        messageKeyword: "validation.invalid",
        issues: issuePaths.map((path) => ({
            path,
            messageKeyword: "validation.required",
        })),
    };
}

describe("useFormPages", () => {
    describe("success", () => {
        it("lays out the schema's pages without errors when there is no validation error", () => {
            // Arrange
            const formSchema = schema();

            // Act
            const { result } = renderHook(() =>
                useFormPages(formSchema, undefined, null),
            );

            // Assert
            expect(result.current.resolvedLayout.pages.length).toBeGreaterThan(
                0,
            );
            expect(result.current.errorCountByPage).toEqual({});
        });

        it("counts the validation issues of each page by the node they concern", () => {
            // Arrange
            const error = validationError([
                [answerKey(firstNodeId)],
                [answerKey(secondNodeId)],
            ]);

            // Act
            const { result } = renderHook(() =>
                useFormPages(schema(), undefined, error),
            );

            // Assert
            const pageId = result.current.resolvedLayout.pages[0]?.id ?? "";
            expect(result.current.errorCountByPage).toEqual({ [pageId]: 2 });
        });

        it("ignores issues whose path does not start with a field key", () => {
            // Arrange
            const error = validationError([[0, answerKey(firstNodeId)]]);

            // Act
            const { result } = renderHook(() =>
                useFormPages(schema(), undefined, error),
            );

            // Assert
            expect(result.current.errorCountByPage).toEqual({});
        });

        it("ignores issues on a node that belongs to no page of the form", () => {
            // Arrange
            const error = validationError([[answerKey(unknownNodeId)]]);

            // Act
            const { result } = renderHook(() =>
                useFormPages(schema(), undefined, error),
            );

            // Assert
            expect(result.current.errorCountByPage).toEqual({});
        });
    });
});
