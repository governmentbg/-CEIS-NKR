"use client";

import { cva, type VariantProps } from "class-variance-authority";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn, tw } from "@/components/lib/utils";

const pageTitleVariants = cva(tw`font-semibold text-blue-900`, {
    variants: {
        size: {
            default: tw`sm:text-[56px] sm:leading-16 font-extrabold text-4xl leading-10`,
            small: tw`sm:text-4xl sm:leading-11 font-extrabold text-3xl leading-8`,
        },
    },
    defaultVariants: {
        size: "default",
    },
});

export function PageTitle({
    titleKeyword,
    title,
    size = "default",
    className,
}: {
    titleKeyword?: Keyword;
    title?: string;
    className?: string;
} & VariantProps<typeof pageTitleVariants>) {
    const t = useTranslator();

    return (
        <h1 className={cn(pageTitleVariants({ size, className }))}>
            {title ?? (titleKeyword && t(titleKeyword))}
        </h1>
    );
}
