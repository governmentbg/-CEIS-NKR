import type { ValidationIssue } from "../result";
import { validationKeywords } from "./validation-keywords";

export function validateMinLength(params: {
    path: readonly string[];
    value: string;
    minLength: number;
}): readonly ValidationIssue[] {
    if (params.value.trim().length < params.minLength) {
        return [
            {
                path: params.path,
                messageKeyword: `${validationKeywords.minLength}|min:${params.minLength}`,
            },
        ];
    }
    return [];
}
