import type { z } from "zod";

import {
    failure,
    failureKind,
    type Result,
    type ResultError,
    success,
    type ValidationIssuePathSegment,
} from "../../domain/result";
import { str } from "../localization";

export type ValidationInput<TSchema extends z.ZodType> = {
    readonly schema: TSchema;
    readonly input: unknown;
    readonly messageKeyword?: string;
};

export function validateInput<TSchema extends z.ZodType>({
    schema,
    input,
    messageKeyword = str.core.validation.invalid,
}: ValidationInput<TSchema>): Result<z.output<TSchema>> {
    const result = schema.safeParse(input);

    if (!result.success) {
        return failure(toValidationError(result.error, messageKeyword));
    }

    return success(result.data);
}

function toValidationError(
    error: z.ZodError,
    messageKeyword: string,
): ResultError {
    return {
        kind: failureKind.validation,
        messageKeyword,
        issues: error.issues.map((issue) => ({
            path: issue.path.filter(
                (segment): segment is ValidationIssuePathSegment =>
                    typeof segment === "string" || typeof segment === "number",
            ),
            messageKeyword: issue.message,
        })),
    };
}
