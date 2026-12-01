import { Input as InputPrimitive } from "@base-ui/react/input";
import type * as React from "react";

import { cn } from "@/components/lib/utils";

const inputClassName = `
    h-11 w-full min-w-0 rounded-lg border border-blue-500 bg-transparent px-2.5
    py-0.5 text-sm text-blue-900 transition-colors outline-none
    placeholder:text-blacks-600 focus-visible:ring-1 not-placeholder-shown:bg-blue-50
    focus-visible:ring-blue-500 disabled:pointer-events-none disabled:cursor-not-allowed
    disabled:border-blacks-700 disabled:text-blacks-700 disabled:bg-blacks-50 disabled:opacity-70 aria-invalid:border-destructive aria-invalid:focus-visible:ring-1 aria-invalid:ring-destructive
    data-valid:border-success-900 data-valid:focus-visible:ring-success-900
`;

function Input({
    className,
    type,
    placeholder = " ",
    ...props
}: React.ComponentProps<"input">) {
    // Locked inputs render their value in the same muted tone as a placeholder,
    // so a sample placeholder on an empty locked field reads like a real value.
    const isLocked = props.disabled || props.readOnly;

    return (
        <InputPrimitive
            type={type}
            placeholder={isLocked ? " " : placeholder}
            data-slot="input"
            className={cn(inputClassName, className)}
            {...props}
        />
    );
}

export { Input, inputClassName };
