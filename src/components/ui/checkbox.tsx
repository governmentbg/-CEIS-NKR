"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { IconCheck } from "@tabler/icons-react";
import { cn } from "@/components/lib/utils";

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
    return (
        <CheckboxPrimitive.Root
            data-slot="checkbox"
            className={cn(
                `peer relative flex size-6 shrink-0 items-center justify-center rounded-lg
                border border-blue-500 transition-shadow outline-none group-has-disabled/field:opacity-50
                after:absolute after:-inset-x-3 after:inset-y-0 focus-visible:border-ring focus-visible:ring-1
                focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50
                data-disabled:cursor-not-allowed data-disabled:opacity-50
                aria-invalid:border-destructive data-checked:text-blue-900
                aria-invalid:aria-checked:border-destructive data-checked:bg-blacks-50
                `,
                className,
            )}
            {...props}
        >
            <CheckboxPrimitive.Indicator
                data-slot="checkbox-indicator"
                className="grid place-content-center text-current transition-none [&>svg]:size-5"
            >
                <IconCheck />
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    );
}

export { Checkbox };
