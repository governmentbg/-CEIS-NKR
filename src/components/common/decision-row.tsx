import Link from "next/link";

import { DecisionRowMenu } from "@/components/common/decision-row-menu";
import { Badge } from "@/components/ui/badge";

// One decision in a procedure's decisions list: what it is, how far along it
// is, and the way into it. Shared because both the procedure feature and the
// features that own the decisions render these rows. A row whose decision
// offers more than opening it passes its own menu.
export function DecisionRow({
    badge,
    detail,
    href,
    label,
    menu,
}: {
    readonly badge?: string;
    readonly detail?: string;
    readonly href: string;
    readonly label: string;
    readonly menu?: React.ReactNode;
}) {
    return (
        <li className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
            <div className="grid gap-1">
                <Link
                    className="text-sm font-bold text-blue-900 hover:underline"
                    href={href}
                >
                    {label}
                </Link>
                {detail && (
                    <span className="text-xs text-muted-foreground">
                        {detail}
                    </span>
                )}
            </div>
            <div className="flex items-center gap-2">
                {badge && <Badge variant="secondary">{badge}</Badge>}
                {menu ?? <DecisionRowMenu href={href} />}
            </div>
        </li>
    );
}
