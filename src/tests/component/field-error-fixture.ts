import { failureKind, type ResultError } from "@/building-blocks/domain/result";

// A validation failure shaped the way a Server Action returns one, so a test
// can render a field in its error state without reaching an action.
export function validationErrorForField(fieldName: string): ResultError {
    return {
        kind: failureKind.validation,
        messageKeyword: "str_core_validation_invalid",
        issues: [
            {
                path: [fieldName],
                messageKeyword: "str_core_validation_required",
            },
        ],
    };
}
