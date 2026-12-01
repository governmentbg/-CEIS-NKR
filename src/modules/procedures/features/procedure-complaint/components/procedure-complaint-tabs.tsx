"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";

const tabClassName =
    "relative -mb-px min-h-11 px-4 text-sm font-bold transition-colors";

// The decisions and rulings tab unlocks once the complaint is published: a
// reviewing body's act only exists after the complaint reaches it.
export function ProcedureComplaintTabs({
    complaintPath,
    status,
}: {
    readonly complaintPath: string;
    readonly status: ProcedureComplaintStatus;
}) {
    const t = useTranslator();
    const pathname = usePathname();

    const decisionsUnlocked = status === ProcedureComplaintStatus.Published;
    const decisionsPath = `${complaintPath}/decisions`;
    const dataActive = pathname === complaintPath;

    return (
        <nav
            aria-label={t(str.procedures.detail.steps.complaintsTitle)}
            className="flex gap-1 border-b border-slate-200"
        >
            <Link
                aria-current={dataActive ? "page" : undefined}
                className={cn(
                    tabClassName,
                    dataActive
                        ? "text-blue-900"
                        : "text-muted-foreground hover:text-blue-900",
                )}
                href={complaintPath}
            >
                {t(str.procedures.complaints.tabs.data)}
                <span
                    aria-hidden="true"
                    className={cn(
                        "absolute inset-x-0 bottom-0 h-0.5 rounded-full transition",
                        dataActive ? "bg-orange-500" : "bg-transparent",
                    )}
                />
            </Link>

            {decisionsUnlocked ? (
                <Link
                    aria-current={
                        pathname === decisionsPath ? "page" : undefined
                    }
                    className={cn(
                        tabClassName,
                        pathname === decisionsPath
                            ? "text-blue-900"
                            : "text-muted-foreground hover:text-blue-900",
                    )}
                    href={decisionsPath}
                >
                    {t(str.procedures.complaints.tabs.decisions)}
                    <span
                        aria-hidden="true"
                        className={cn(
                            "absolute inset-x-0 bottom-0 h-0.5 rounded-full transition",
                            pathname === decisionsPath
                                ? "bg-orange-500"
                                : "bg-transparent",
                        )}
                    />
                </Link>
            ) : (
                <span
                    className={cn(
                        tabClassName,
                        "cursor-not-allowed text-muted-foreground opacity-40",
                    )}
                    title={t(str.procedures.complaints.decisions.lockedHint)}
                >
                    {t(str.procedures.complaints.tabs.decisions)}
                </span>
            )}
        </nav>
    );
}
