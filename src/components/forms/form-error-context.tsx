"use client";

import { createContext, useContext } from "react";
import type { ResultError } from "@/building-blocks/domain/result";

const FormErrorContext = createContext<ResultError | null>(null);

export const FormErrorProvider = FormErrorContext.Provider;

export function useFieldError(
    resultError?: ResultError | null,
): ResultError | null {
    const contextError = useContext(FormErrorContext);
    // Explicit prop (including null) wins; fall back to context only when omitted.
    return resultError === undefined ? contextError : resultError;
}
