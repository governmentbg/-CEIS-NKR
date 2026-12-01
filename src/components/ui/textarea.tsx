import type * as React from "react";

import { cn, tw } from "@/components/lib/utils";

function Textarea({
    className,
    placeholder = " ",
    ...props
}: React.ComponentProps<"textarea">) {
    return (
        <textarea
            data-slot="textarea"
            placeholder={placeholder}
            className={cn(
                tw`flex field-sizing-content min-h-16 w-full resize-none rounded-lg border
                border-blue-500 bg-transparent px-2.5 py-2 text-sm text-blue-900 transition-colors
                outline-none placeholder:text-blacks-600 not-placeholder-shown:bg-blue-50
                focus-visible:ring-1 focus-visible:ring-blue-500 disabled:pointer-events-none
                disabled:cursor-not-allowed disabled:border-blacks-700 disabled:bg-blacks-50
                disabled:text-blacks-700 disabled:opacity-70 aria-invalid:border-destructive aria-invalid:ring-destructive
                aria-invalid:focus-visible:ring-1 data-valid:border-success-900
                data-valid:focus-visible:ring-success-900`,
                className,
            )}
            {...props}
        />
    );
}

export { Textarea };
