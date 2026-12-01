"use client";

import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { tw } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";

interface PublicationFormStepPagerProps {
    readonly previousHref: string | null;
    readonly nextHref: string | null;
}

// Pinned to the viewport so the walk between the form's stops stays reachable
// from anywhere in a section, however long it is.
export function PublicationFormStepPager({
    previousHref,
    nextHref,
}: PublicationFormStepPagerProps) {
    const t = useTranslator();

    if (previousHref === null && nextHref === null) {
        return null;
    }

    return (
        <nav
            aria-label={t(str.publicationForms.pager.steps)}
            className="fixed right-6 bottom-6 z-40 flex gap-3"
        >
            <StepButton
                className={previousClassName}
                emphasis="tertiary"
                href={previousHref}
            >
                <IconChevronLeft aria-hidden="true" />
                {t(str.publicationForms.pager.previous)}
            </StepButton>
            <StepButton
                className={nextClassName}
                emphasis="primary"
                href={nextHref}
            >
                {t(str.publicationForms.pager.next)}
                <IconChevronRight aria-hidden="true" />
            </StepButton>
        </nav>
    );
}

const pillClassName = tw`gap-1.5 rounded-full shadow-lg [&_svg:not([class*='size-'])]:size-5`;

// The pager floats over form content, so the outlined button needs an opaque
// fill and a stronger border than the tertiary default to stay legible.
const previousClassName = tw`${pillClassName} border-blue-400 bg-background pr-6 pl-4 disabled:bg-background`;

const nextClassName = tw`${pillClassName} pr-4 pl-6`;

// An anchor carries no disabled state, so an unreachable end renders as a real
// disabled button instead of a link that goes nowhere.
function StepButton({
    children,
    className,
    emphasis,
    href,
}: {
    readonly children: React.ReactNode;
    readonly className: string;
    readonly emphasis: "primary" | "tertiary";
    readonly href: string | null;
}) {
    if (href === null) {
        return (
            <Button
                className={className}
                disabled
                emphasis={emphasis}
                type="button"
            >
                {children}
            </Button>
        );
    }

    return (
        <Button
            className={className}
            emphasis={emphasis}
            nativeButton={false}
            render={<Link href={href} />}
        >
            {children}
        </Button>
    );
}
