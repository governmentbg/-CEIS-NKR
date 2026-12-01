"use client";

import Link from "next/link";
import { Fragment } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { Badge } from "@/components/ui/badge";

export interface PublicationCardProps {
    readonly title: string;
    // Null when the form behind the publication is unknown to every provider,
    // in which case the card has nothing to open and no status to show.
    readonly status: PublicationFormStatus | null;
    readonly statusLabel: string | null;
    readonly href: string | null;
    readonly details: readonly string[];
    readonly actions?: React.ReactNode;
}

// One publication of a procedure or a concession. The whole card opens the
// form: the title is the link and stretches over the card, while the actions
// slot sits above that stretched area so it stays its own control instead of a
// link inside a link. Takes pre-translated copy because the two modules that
// render it word their details differently.
export function PublicationCard({
    title,
    status,
    statusLabel,
    href,
    details,
    actions,
}: PublicationCardProps) {
    const t = useTranslator();

    if (status === null || statusLabel === null) {
        return (
            <article className="flex flex-col items-start gap-2 rounded-lg border border-border p-6">
                <h2 className="font-semibold text-foreground text-lg">
                    {title}
                </h2>
                <p className="text-muted-foreground text-sm">
                    {t(str.publicationForms.errors.unknownForm)}
                </p>
            </article>
        );
    }

    return (
        <article className="relative isolate flex items-start justify-between gap-4 rounded-lg border border-border p-6 transition-colors has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-blue-900 has-[a:hover]:bg-blacks-50">
            <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-semibold text-foreground text-lg">
                        {href === null ? (
                            title
                        ) : (
                            <Link
                                className="outline-none after:absolute after:inset-0 after:rounded-lg"
                                href={href}
                            >
                                {title}
                            </Link>
                        )}
                    </h2>
                    <Badge
                        variant={
                            status === PublicationFormStatus.PublicationFailed
                                ? "destructive"
                                : "secondary"
                        }
                    >
                        {statusLabel}
                    </Badge>
                </div>
                {details.length > 0 && (
                    <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground text-sm">
                        {details.map((detail, index) => (
                            <Fragment key={detail}>
                                {index > 0 && <span aria-hidden="true">·</span>}
                                <span>{detail}</span>
                            </Fragment>
                        ))}
                    </p>
                )}
            </div>
            {actions && <div className="relative z-10 shrink-0">{actions}</div>}
        </article>
    );
}
