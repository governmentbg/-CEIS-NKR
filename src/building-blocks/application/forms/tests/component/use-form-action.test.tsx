import { act, renderHook } from "@testing-library/react";
import type { FormEvent, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    notFound: vi.fn(),
}));
vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

import { notFound } from "next/navigation";
import { toast } from "sonner";

import { defaultCulture } from "../../../../domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    type ResultError,
    success,
} from "../../../../domain/result";
import type { LanguageCatalogue } from "../../../localization/language-catalogue";
import { LocalizationProvider, str } from "../../../localization-client";
import { useFormAction } from "../../use-form-action";

const successMessage = str.concessions.documents.upload.created;
const translatedSuccessMessage = "Uploaded";
const valueSuccessMessage = str.concessions.documents.newVersion.added;
const translatedValueSuccessMessage = "New version added";
const languageCatalogue = {
    [successMessage]: translatedSuccessMessage,
    [valueSuccessMessage]: translatedValueSuccessMessage,
} as LanguageCatalogue;

const toastSuccess = vi.mocked(toast.success);
const notFoundMock = vi.mocked(notFound);

function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
        <LocalizationProvider
            languageCatalogue={languageCatalogue}
            locale={defaultCulture}
        >
            {children}
        </LocalizationProvider>
    );
}

function createSubmitEvent(fields: Readonly<Record<string, string>>) {
    const form = document.createElement("form");
    for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.name = name;
        input.value = value;
        form.append(input);
    }

    return {
        preventDefault: vi.fn(),
        currentTarget: form,
    } as unknown as FormEvent<HTMLFormElement>;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("useFormAction", () => {
    describe("success", () => {
        it("submits the form fields as the input and toasts the success message", async () => {
            // Arrange
            const fields = { name: "Harbour", code: "H-1" };
            const action = vi.fn(
                async (_input: Record<string, string>): Promise<Result> =>
                    success(),
            );
            const { result } = renderHook(
                () => useFormAction({ action, successMessage }),
                { wrapper: Wrapper },
            );
            const event = createSubmitEvent(fields);

            // Act
            await act(async () => {
                result.current.formProps.onSubmit(event);
            });

            // Assert
            expect(event.preventDefault).toHaveBeenCalled();
            expect(action).toHaveBeenCalledWith(fields);
            expect(toastSuccess).toHaveBeenCalledWith(translatedSuccessMessage);
            expect(result.current.error).toBeNull();
        });

        it("derives the success message from the returned value and hands the value on", async () => {
            // Arrange
            const value = { documentId: "document-1" };
            const input = { documentId: value.documentId };
            const successMessageFromValue = vi.fn(() => valueSuccessMessage);
            const onSuccessAction = vi.fn();
            const action = vi.fn(
                async (_input: typeof input): Promise<Result<typeof value>> =>
                    success(value),
            );
            const { result } = renderHook(
                () =>
                    useFormAction({
                        action,
                        successMessage: successMessageFromValue,
                        onSuccessAction,
                        toInputAction: () => input,
                    }),
                { wrapper: Wrapper },
            );

            // Act
            await act(async () => {
                result.current.formProps.onSubmit(createSubmitEvent({}));
            });

            // Assert
            expect(action).toHaveBeenCalledWith(input);
            expect(successMessageFromValue).toHaveBeenCalledWith(value);
            expect(toastSuccess).toHaveBeenCalledWith(
                translatedValueSuccessMessage,
            );
            expect(onSuccessAction).toHaveBeenCalledWith(value);
        });

        it("clears a previous error on reset", async () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.validation,
                messageKeyword: "str_validation_error",
                issues: [{ path: ["name"], messageKeyword: "str_required" }],
            };
            const action = vi.fn(async (): Promise<Result> => failure(error));
            const { result } = renderHook(
                () => useFormAction({ action, successMessage }),
                { wrapper: Wrapper },
            );
            await act(async () => {
                result.current.formProps.onSubmit(createSubmitEvent({}));
            });
            const errorBeforeReset = result.current.error;

            // Act
            act(() => {
                result.current.reset();
            });

            // Assert
            expect(errorBeforeReset).toEqual(error);
            expect(result.current.error).toBeNull();
            expect(result.current.formProps.error).toBeNull();
        });
    });

    describe("failure", () => {
        it("reports the error and renders not found for a missing record", async () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.notFound,
                messageKeyword: "str_not_found",
            };
            const onErrorAction = vi.fn();
            const action = vi.fn(async (): Promise<Result> => failure(error));
            const { result } = renderHook(
                () => useFormAction({ action, successMessage, onErrorAction }),
                { wrapper: Wrapper },
            );

            // Act
            await act(async () => {
                result.current.formProps.onSubmit(createSubmitEvent({}));
            });

            // Assert
            expect(result.current.error).toEqual(error);
            expect(onErrorAction).toHaveBeenCalledWith(error);
            expect(notFoundMock).toHaveBeenCalledTimes(1);
            expect(toastSuccess).not.toHaveBeenCalled();
        });
    });
});
