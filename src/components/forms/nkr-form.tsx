"use client";

import type { ResultError } from "@/building-blocks/domain/result";
import { FormErrorProvider } from "./form-error-context";

type NkrFormProps = React.ComponentProps<"form"> & {
    error?: ResultError | null;
};

function NkrForm({ error = null, children, ...props }: NkrFormProps) {
    return (
        <FormErrorProvider value={error}>
            <form {...props}>{children}</form>
        </FormErrorProvider>
    );
}

export type { NkrFormProps };
export { NkrForm };
