import {
    IconChevronLeft,
    IconChevronRight,
    IconDots,
} from "@tabler/icons-react";
import Link from "next/link";
import type * as React from "react";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";

function Pagination({
    "aria-label": ariaLabel = "Pagination",
    className,
    ...props
}: React.ComponentProps<"nav">) {
    return (
        <nav
            aria-label={ariaLabel}
            data-slot="pagination"
            className={cn("mx-auto flex w-full justify-center", className)}
            {...props}
        />
    );
}

function PaginationContent({
    className,
    ...props
}: React.ComponentProps<"ul">) {
    return (
        <ul
            data-slot="pagination-content"
            className={cn("flex items-center gap-0.5", className)}
            {...props}
        />
    );
}

function PaginationItem({ ...props }: React.ComponentProps<"li">) {
    return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = {
    isActive?: boolean;
} & Pick<React.ComponentProps<typeof Button>, "size"> &
    React.ComponentProps<"a">;

function PaginationLink({
    className,
    isActive,
    size = "icon",
    href,
    ...props
}: PaginationLinkProps) {
    // Render a Next.js Link for navigable pages so paging is a client-side soft
    // navigation (no full page reload); fall back to a plain anchor for the
    // disabled prev/next controls, which have no href and must not navigate.
    const sharedProps = {
        "aria-current": isActive ? ("page" as const) : undefined,
        "data-slot": "pagination-link",
        "data-active": isActive,
        ...props,
    };

    return (
        <Button
            emphasis="tertiary"
            size={size}
            className={cn(className)}
            nativeButton={false}
            render={
                href !== undefined ? (
                    <Link href={href} {...sharedProps} />
                ) : (
                    <a {...sharedProps} />
                )
            }
        />
    );
}

function PaginationPrevious({
    className,
    text = "Previous",
    ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
    return (
        <PaginationLink
            aria-label={text}
            size="default"
            className={cn("pl-2!", className)}
            {...props}
        >
            <IconChevronLeft data-icon="inline-start" />
            <span className="hidden sm:block">{text}</span>
        </PaginationLink>
    );
}

function PaginationNext({
    className,
    text = "Next",
    ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
    return (
        <PaginationLink
            aria-label={text}
            size="default"
            className={cn("pr-2!", className)}
            {...props}
        >
            <span className="hidden sm:block">{text}</span>
            <IconChevronRight data-icon="inline-end" />
        </PaginationLink>
    );
}

function PaginationEllipsis({
    className,
    text = "More pages",
    ...props
}: React.ComponentProps<"span"> & { text?: string }) {
    return (
        <span
            aria-hidden
            data-slot="pagination-ellipsis"
            className={cn(
                "flex size-7 items-center justify-center [&_svg:not([class*='size-'])]:size-3.5",
                className,
            )}
            {...props}
        >
            <IconDots />
            <span className="sr-only">{text}</span>
        </span>
    );
}

export {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
};
