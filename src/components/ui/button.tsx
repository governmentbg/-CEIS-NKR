import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn, tw } from "@/components/lib/utils";

const buttonVariants = cva(
    tw`group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-2 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`,
    {
        variants: {
            color: {
                blue: "",
                orange: "",
                red: "",
                green: "",
            },
            // Disabled styling is color-agnostic per the Figma: a neutral gray
            // for every color, so it lives on the emphasis axis, not per color.
            emphasis: {
                primary: tw`disabled:border-transparent disabled:bg-muted-foreground/40 disabled:text-white`,
                secondary: tw`disabled:border-transparent disabled:bg-muted disabled:text-muted-foreground/60`,
                tertiary: tw`disabled:border-border disabled:bg-transparent disabled:text-muted-foreground/60`,
            },
            size: {
                default: tw`h-11 gap-1 px-4 text-base [&_svg:not([class*='size-'])]:size-4`,
                xs: tw`h-6 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-2.5`,
                sm: tw`h-9 gap-1 px-2 text-sm [&_svg:not([class*='size-'])]:size-3`,
                lg: tw`h-12 gap-1 px-4 text-lg [&_svg:not([class*='size-'])]:size-4`,
                icon: tw`size-11 [&_svg:not([class*='size-'])]:size-3.5`,
                "icon-2xs": tw`size-6 rounded-sm [&_svg:not([class*='size-'])]:size-2.5`,
                "icon-xs": tw`size-8 rounded-sm [&_svg:not([class*='size-'])]:size-3`,
                "icon-sm": tw`size-9 [&_svg:not([class*='size-'])]:size-3`,
                "icon-lg": tw`size-12 [&_svg:not([class*='size-'])]:size-4`,
            },
        },
        compoundVariants: [
            // Blue — Primary: solid fill, lighter on hover, darker on active.
            {
                color: "blue",
                emphasis: "primary",
                class: tw`bg-blue-500 text-white hover:bg-blue-400 active:bg-blue-700 focus-visible:ring-blue-900`,
            },
            // Blue — Secondary: tinted fill, dark text.
            {
                color: "blue",
                emphasis: "secondary",
                class: tw`bg-blue-100 text-blue-900 hover:bg-blue-50 active:bg-blue-400 active:text-white focus-visible:ring-blue-900`,
            },
            // Blue — Tertiary: outline only, tinted on hover.
            {
                color: "blue",
                emphasis: "tertiary",
                class: tw`border-blue-100 bg-transparent text-blue-900 hover:bg-blue-100 active:bg-blue-200 focus-visible:ring-blue-900`,
            },
            // Orange — Primary: solid fill, lighter on hover, darker on active.
            {
                color: "orange",
                emphasis: "primary",
                class: tw`bg-orange-500 text-blue-900 hover:bg-orange-300 active:bg-orange-600 focus-visible:ring-blue-900`,
            },
            // Orange — Secondary: tinted fill.
            {
                color: "orange",
                emphasis: "secondary",
                class: tw`bg-orange-200 text-blue-900 hover:bg-orange-100 active:bg-orange-400 active:text-blue-900 focus-visible:ring-blue-900`,
            },
            // Orange — Tertiary: outline only, tinted on hover.
            {
                color: "orange",
                emphasis: "tertiary",
                class: tw`border-orange-100 bg-transparent text-blue-900 hover:bg-orange-200 active:bg-orange-300 focus-visible:ring-blue-900`,
            },
            // Red — Primary: solid destructive fill.
            {
                color: "red",
                emphasis: "primary",
                class: tw`bg-destructive text-white hover:bg-destructive/90 active:bg-destructive/80 focus-visible:ring-destructive/40`,
            },
            // Red — Secondary: tinted destructive fill.
            {
                color: "red",
                emphasis: "secondary",
                class: tw`bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/25 focus-visible:ring-destructive/40`,
            },
            // Red — Tertiary: outline only, tinted on hover.
            {
                color: "red",
                emphasis: "tertiary",
                class: tw`border-destructive/20 bg-transparent text-destructive hover:bg-destructive/10 active:bg-destructive/20 focus-visible:ring-destructive/40`,
            },
            // Green — Primary: solid success fill for a positive terminal action.
            {
                color: "green",
                emphasis: "primary",
                class: tw`bg-success-900 text-white hover:bg-success-900/90 active:bg-success-900/80 focus-visible:ring-success-900/40`,
            },
            // Green — Secondary: tinted success fill.
            {
                color: "green",
                emphasis: "secondary",
                class: tw`bg-success-400 text-blue-900 hover:bg-success-400/80 active:bg-success-400/60 focus-visible:ring-success-900/40`,
            },
            // Green — Tertiary: outline only, tinted on hover.
            {
                color: "green",
                emphasis: "tertiary",
                class: tw`border-success-400 bg-transparent text-success-900 hover:bg-success-400/30 active:bg-success-400/50 focus-visible:ring-success-900/40`,
            },
        ],
        defaultVariants: {
            color: "blue",
            emphasis: "primary",
            size: "default",
        },
    },
);

function Button({
    className,
    color = "blue",
    emphasis = "primary",
    size = "default",
    ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
    return (
        <ButtonPrimitive
            data-slot="button"
            className={cn(buttonVariants({ color, emphasis, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
