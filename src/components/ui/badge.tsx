import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { cn, tw } from "@/components/lib/utils";

const badgeVariants = cva(
    tw`group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center
    gap-1 overflow-hidden rounded-lg border border-transparent px-1 py-0.5 text-xs
    font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px]
    focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5
    aria-invalid:border-destructive aria-invalid:ring-destructive/20
    [&>svg]:pointer-events-none [&>svg]:size-2.5!`,
    {
        variants: {
            variant: {
                default: tw`bg-primary text-primary-foreground [a]:hover:bg-primary/80`,
                secondary: tw`bg-secondary text-blue-900 [a]:hover:bg-secondary/80`,
                destructive: tw`bg-destructive/10 text-destructive focus-visible:ring-destructive/20
                    [a]:hover:bg-destructive/20`,
                outline: tw`border-border bg-input/20 text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground`,
                // Like `outline`, but opaque: the translucent fill of `outline`
                // takes on whatever sits behind it, which loses contrast on a
                // tinted band.
                white: tw`border-border bg-white text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground`,
                ghost: tw`hover:bg-muted hover:text-muted-foreground`,
                link: tw`text-primary underline-offset-4 hover:underline cursor-pointer`,
                warning: tw`bg-light-100 text-blue-900 focus-visible:ring-orange-500/20
                    [a]:hover:bg-orange-500/20`,
                // A fully rounded outline pill, for annotations that sit next to
                // a status badge and must not read as one.
                muted: tw`rounded-full border-border bg-white px-1.5 text-muted-foreground
                    [a]:hover:bg-muted`,
                success: tw`bg-success-400 text-blue-900 focus-visible:ring-success-400/50
                    [a]:hover:bg-success-400/50`,
            },
        },
        defaultVariants: {
            variant: "default",
        },
    },
);

function Badge({
    className,
    variant = "default",
    render,
    ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
    return useRender({
        defaultTagName: "span",
        props: mergeProps<"span">(
            {
                className: cn(badgeVariants({ variant }), className),
            },
            props,
        ),
        render,
        state: {
            slot: "badge",
            variant,
        },
    });
}

export { Badge, badgeVariants };
