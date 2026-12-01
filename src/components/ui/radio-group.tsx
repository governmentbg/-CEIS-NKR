"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";

import { cn, tw } from "@/components/lib/utils";

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
    return (
        <RadioGroupPrimitive
            data-slot="radio-group"
            className={cn("grid w-full gap-3", className)}
            {...props}
        />
    );
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
    return (
        <RadioPrimitive.Root
            data-slot="radio-group-item"
            className={cn(
                tw`group/radio-group-item peer relative flex aspect-square size-6
                shrink-0 rounded-full border border-blue-500 outline-none after:absolute
                after:-inset-x-3 after:inset-y-0 after:content-[''] focus-visible:border-ring focus-visible:ring-3
                focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50
                data-disabled:cursor-not-allowed data-disabled:opacity-50
                aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20
                aria-invalid:aria-checked:border-destructive`,
                className,
            )}
            {...props}
        >
            <RadioPrimitive.Indicator
                data-slot="radio-group-indicator"
                className="flex size-6 items-center justify-center"
            >
                <span className="absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500" />
            </RadioPrimitive.Indicator>
        </RadioPrimitive.Root>
    );
}

export { RadioGroup, RadioGroupItem };
