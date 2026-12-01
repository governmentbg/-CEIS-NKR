"use client";

import { toast } from "sonner";
import { pathMatches, type ResultError } from "../../domain/result";
import {
    type Translator,
    translateErrorMessageKeyword,
} from "../localization/translator-core";

function getFieldValidationError(
    error: ResultError | null | undefined,
    field: string | undefined,
    t: Translator,
): string | null {
    if (!error || !field) {
        return null;
    }

    const issue = (error.issues ?? []).find((validationIssue) =>
        pathMatches(validationIssue.path, [field]),
    );

    if (!issue) {
        return null;
    }

    return translateErrorMessageKeyword(issue.messageKeyword, t);
}

function getResultErrorMessage(
    error: ResultError | null | undefined,
    t: Translator,
): string | null {
    if (!error) {
        return null;
    }

    return translateErrorMessageKeyword(error.messageKeyword, t);
}

function showToastError(
    error: ResultError | null | undefined,
    t: Translator,
    showOnlyIfNoValidationIssues = false,
): void {
    if (showOnlyIfNoValidationIssues && (error?.issues?.length ?? 0) > 0) {
        return;
    }

    const message = getResultErrorMessage(error, t);

    if (message) {
        toast.error(message);
    }
}

export const formValidationService = {
    translateErrorMessageKeyword,
    getFieldValidationError,
    getResultErrorMessage,
    showToastError,
};
