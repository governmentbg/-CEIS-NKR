import Link from "next/link";

import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    type PublicationStepRow,
    stepStateBadgeVariant,
    stepStateKeyword,
} from "./publication-step-rows";

// The publish step's readiness summary: one row per step the publication gates
// on, each linking back to where the operator fixes it. Shared by every publish
// step — the procedure's initial and amendment ones and the concession's —
// which differ only in the rows they build and the publish action they pass as
// children.
export async function PublicationStepChecklist({
    children,
    introKeyword,
    rows,
}: {
    readonly children: React.ReactNode;
    readonly introKeyword: Keyword;
    readonly rows: readonly PublicationStepRow[];
}) {
    const t = await getTranslator();

    return (
        <div className="flex flex-col gap-6">
            <p className="text-muted-foreground text-sm">{t(introKeyword)}</p>
            <ul className="flex flex-col gap-3">
                {rows.map((row) => {
                    const hasBody =
                        Boolean(row.message) ||
                        row.issues.length > 0 ||
                        Boolean(row.action);

                    return (
                        <li
                            className="flex flex-col rounded-lg border border-border"
                            // Several rows may link to one page — every form
                            // of a publication set lives on the forms page —
                            // but each carries its own title.
                            key={`${row.href}:${row.titleKeyword}`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                                <div className="flex items-center gap-3">
                                    <h2 className="font-medium text-foreground text-sm">
                                        {t(row.titleKeyword)}
                                    </h2>
                                    <Badge
                                        variant={stepStateBadgeVariant(
                                            row.state,
                                        )}
                                    >
                                        {t(stepStateKeyword(row.state))}
                                    </Badge>
                                </div>
                                {row.state !== "unavailable" && (
                                    <Button
                                        emphasis="secondary"
                                        nativeButton={false}
                                        render={<Link href={row.href} />}
                                        size="sm"
                                    >
                                        {t(str.publicationStep.goToStep)}
                                    </Button>
                                )}
                            </div>
                            {hasBody && (
                                <div className="flex flex-col gap-3 border-border border-t p-4">
                                    {row.message && (
                                        <p className="text-muted-foreground text-sm">
                                            {row.message}
                                        </p>
                                    )}
                                    {row.issues.length > 0 && (
                                        <div className="flex flex-col gap-1">
                                            <p className="font-medium text-destructive text-sm">
                                                {t(
                                                    str.publicationStep
                                                        .missingFields,
                                                )}
                                            </p>
                                            <ul className="flex flex-wrap gap-x-2 gap-y-1">
                                                {row.issues.map((issue) => (
                                                    <li
                                                        className="text-muted-foreground text-sm after:content-[','] last:after:content-['']"
                                                        key={issue.field}
                                                    >
                                                        {issue.label}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                    {row.action}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {children}
        </div>
    );
}
