"use client";

import { notFound } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    type Result,
    type ResultError,
    successValue,
} from "../../domain/result";
import { useTranslator } from "../localization/client";
import type { Keyword } from "../localization/keywords";
import { formValidationService } from "./form-error-service";

const initialResult: Result = { isSuccess: true };

type UseFormActionOptions<TInput, TValue = undefined> = {
    readonly action: (input: TInput) => Promise<Result<TValue>>;
    readonly successMessage: Keyword | ((value: TValue) => Keyword);
    readonly onSuccessAction?: (value: TValue) => void;
    readonly onErrorAction?: (error: ResultError) => void;
    readonly toInputAction?: (formData: FormData) => TInput;
};

export function useFormAction<TInput, TValue = undefined>({
    action,
    successMessage,
    onSuccessAction: onSuccess,
    onErrorAction: onError,
    toInputAction: toInput,
}: UseFormActionOptions<TInput, TValue>) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();
    const [result, setResult] = useState<Result>(initialResult);
    const error = result.isSuccess ? null : result.error;

    function reset() {
        setResult(initialResult);
    }

    function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const input = (
            toInput ? toInput(formData) : Object.fromEntries(formData)
        ) as TInput;

        startTransition(async () => {
            const actionResult = await action(input);

            if (actionResult.isSuccess) {
                setResult(initialResult);
                const value = successValue(actionResult);
                const message =
                    typeof successMessage === "function"
                        ? successMessage(value)
                        : successMessage;
                toast.success(t(message));
                onSuccess?.(value);
            } else {
                setResult(actionResult);
                formValidationService.showToastError(
                    actionResult.error,
                    t,
                    true,
                );
                onError?.(actionResult.error);

                if (actionResult.error.kind === "not_found") {
                    notFound();
                }
            }
        });
    }

    return {
        isPending,
        error,
        reset,
        formProps: { noValidate: true, error, onSubmit } as const,
    };
}
