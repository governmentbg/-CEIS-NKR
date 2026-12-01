"use client";

import { IconChevronDown } from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { withPointNumber } from "@/building-blocks/publication-forms-shared/domain";
import type { PublicationFormNavView } from "@/building-blocks/publication-forms-shared/presentation";
import {
    type StepCompletion,
    StepCompletionIcon,
    StepCompletionTooltip,
} from "@/components/common/step-completion";
import { useCloseMobileNav } from "@/components/mobile-nav-context";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
// Imported by file path rather than the concessionaire-selection-decision
// barrel: that feature already depends on the procedure feature, so routing this
// back-edge through its index would make the feature dependency graph cyclic,
// and the barrel reaches server-only modules a client component cannot bundle.
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import type { ProcedureStepCompletion } from "../../application/get-procedure-step-completion/procedure-step-completion-rules";
import { resolveProcedureManagementEntry } from "../../domain/procedure-lifecycle-actions";
import {
    isPublishedProcedureStatus,
    type ProcedureStatus,
} from "../../domain/procedure-status";

interface NavItem {
    readonly group: "steps" | "complaints" | "management";
    // A non-link heading drawn above the first item of the group, for a group
    // whose children are management pages rather than steps in the sequence.
    readonly groupLabel?: string;
    readonly exact: boolean;
    readonly href: string;
    readonly label: string;
    readonly completion: StepCompletion | null;
}

function publicationFormSectionPath(
    basePath: string,
    procedurePublicationId: string,
    sectionId: string,
): string {
    return `${basePath}/publication-form/${procedurePublicationId}/${sectionId}`;
}

interface DecisionsNavItem {
    readonly amendmentDecisionId: string;
}

interface ConcessionaireSelectionDecisionNavItem {
    readonly id: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
}

const selectionDecisionLabelKeywordByKind = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        str.procedures.detail.nav.concessionaireSelectionDecision,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        str.procedures.detail.nav.secondRankConcessionaireSelectionDecision,
} as const;

interface DecisionsNav {
    // Unset for a procedure the previous registry published, which was migrated
    // without an opening decision (ADR migration-0006).
    readonly openingDecisionPath?: string;
    // A repeat is opened by the decision that terminated its predecessor, which
    // the menu names differently (ADR 0039).
    readonly isRepeat?: boolean;
    readonly amendmentDecisions: readonly DecisionsNavItem[];
    // Set only once a termination decision has been started, so a procedure
    // that is merely terminable shows no dead link.
    readonly terminationDecisionPath?: string;
}

export function ProcedureStepNav({
    basePath,
    concessionaireSelectionDecisions,
    decisionsNav,
    hasBatch,
    isAmendment,
    procedureStatus,
    publicationNavs,
    stepCompletion,
}: {
    readonly basePath: string;
    readonly concessionaireSelectionDecisions: readonly ConcessionaireSelectionDecisionNavItem[];
    readonly decisionsNav?: DecisionsNav;
    // Whether the procedure is entered in a registry file: from the moment an
    // original opens for submission, and from Draft for a repeat, which is
    // created inside the file it continues.
    readonly hasBatch: boolean;
    readonly isAmendment: boolean;
    readonly procedureStatus: ProcedureStatus;
    readonly publicationNavs?: readonly PublicationFormNavView[];
    readonly stepCompletion: ProcedureStepCompletion;
}) {
    const t = useTranslator();
    const pathname = usePathname();

    // Complaints exist only for a published, non-amendment procedure. Decided
    // complaints stay readable after the procedure ends, so the entry survives
    // into Completed and Terminated.
    const showComplaints =
        !isAmendment && isPublishedProcedureStatus(procedureStatus);

    // The management group has one status-dependent first child: the publishing
    // page until the notice is published, the lifecycle page from then on. Both
    // routes redirect to each other, so the menu and the pages follow one rule.
    const managementEntry = resolveProcedureManagementEntry({
        status: procedureStatus,
        isAmendment,
    });

    // A selection decision is created from the decisions page, so its link
    // appears only after it exists; it then stays reachable, because signing it
    // completes the procedure and moves it out of the status that allowed the
    // selection.
    const concessionaireSelectionDecisionPath = (decisionId: string): string =>
        `${basePath}/concessionaire-selection-decision/${decisionId}`;

    // The decision routes are siblings of `/decisions`, not children, so the step
    // link cannot infer its active state from the pathname prefix alone.
    const decisionPaths = decisionsNav
        ? [
              ...(decisionsNav.openingDecisionPath
                  ? [decisionsNav.openingDecisionPath]
                  : []),
              ...decisionsNav.amendmentDecisions.map(
                  (decision) =>
                      `${basePath}/amendment-decision/${decision.amendmentDecisionId}`,
              ),
              ...concessionaireSelectionDecisions.map((decision) =>
                  concessionaireSelectionDecisionPath(decision.id),
              ),
              ...(decisionsNav.terminationDecisionPath
                  ? [decisionsNav.terminationDecisionPath]
                  : []),
          ]
        : [];

    // Grouped like the workspace navigation: a group change draws a separator, so
    // the complaint file reads as its own area rather than a sixth step in the
    // publication sequence.
    const items: readonly NavItem[] = [
        {
            group: "steps",
            exact: true,
            href: basePath,
            label: t(str.procedures.detail.nav.basic),
            completion: stepCompletion.basicData,
        },
        {
            group: "steps",
            exact: false,
            href: `${basePath}/publication-form`,
            label: t(str.procedures.detail.nav.publicationForm),
            completion: stepCompletion.publicationForms,
        },
        {
            group: "steps",
            exact: false,
            href: `${basePath}/decisions`,
            label: t(str.procedures.detail.nav.decisions),
            completion: stepCompletion.decisions,
        },
        {
            group: "steps",
            exact: false,
            href: `${basePath}/documents`,
            label: t(str.procedures.detail.nav.documents),
            completion: stepCompletion.documents,
        },
        ...(showComplaints
            ? [
                  {
                      group: "complaints" as const,
                      exact: false,
                      href: `${basePath}/complaints`,
                      label: t(str.procedures.detail.nav.complaints),
                      completion: stepCompletion.complaints,
                  },
              ]
            : []),
        managementEntry === "publication"
            ? {
                  group: "management" as const,
                  groupLabel: t(str.procedures.detail.nav.management),
                  exact: false,
                  href: `${basePath}/publication`,
                  label: t(str.procedures.detail.nav.publication),
                  completion: stepCompletion.publication,
              }
            : {
                  group: "management" as const,
                  groupLabel: t(str.procedures.detail.nav.management),
                  exact: false,
                  href: `${basePath}/management`,
                  label: t(str.procedures.detail.nav.procedure),
                  completion: stepCompletion.management,
              },
        ...(hasBatch
            ? [
                  {
                      group: "management" as const,
                      groupLabel: t(str.procedures.detail.nav.management),
                      exact: false,
                      href: `${basePath}/batch`,
                      label: t(str.procedures.detail.nav.batch),
                      completion: stepCompletion.batch,
                  },
              ]
            : []),
    ];

    return (
        <nav
            aria-label={t(str.procedures.detail.nav.label)}
            className="flex gap-2 px-4 pb-3 grow flex-col"
        >
            {items.map((item, index) => {
                const startsGroup =
                    index === 0 || items[index - 1]?.group !== item.group;
                const separatedFromPrevious = index > 0 && startsGroup;

                return (
                    <div
                        className={[
                            "flex flex-col gap-1",
                            separatedFromPrevious
                                ? "mt-2 border-slate-300 border-t pt-2"
                                : "",
                        ].join(" ")}
                        key={item.href}
                    >
                        {startsGroup && item.groupLabel !== undefined && (
                            <span className="px-2 py-1 text-muted-foreground text-xs font-semibold uppercase">
                                {item.groupLabel}
                            </span>
                        )}
                        <div
                            className={
                                item.groupLabel === undefined
                                    ? undefined
                                    : "pl-6"
                            }
                        >
                            <StepLink
                                completion={item.completion}
                                exact={item.exact}
                                forceActive={
                                    item.href === `${basePath}/decisions` &&
                                    decisionPaths.includes(pathname)
                                }
                                href={item.href}
                                label={item.label}
                                pathname={pathname}
                            />
                        </div>
                        {item.href === `${basePath}/publication-form` &&
                            publicationNavs
                                ?.filter((nav) => nav.sections.length > 0)
                                .map((nav) => (
                                    <PublicationSubmenu
                                        basePath={basePath}
                                        completion={
                                            stepCompletion.publicationFormsById[
                                                nav.publicationId
                                            ] ?? null
                                        }
                                        key={nav.publicationId}
                                        pathname={pathname}
                                        publicationNav={nav}
                                    />
                                ))}
                        {item.href === `${basePath}/decisions` &&
                            decisionsNav && (
                                <DecisionsSubmenu
                                    basePath={basePath}
                                    concessionaireSelectionDecisions={
                                        concessionaireSelectionDecisions
                                    }
                                    decisionsNav={decisionsNav}
                                    pathname={pathname}
                                    stepCompletion={stepCompletion}
                                />
                            )}
                    </div>
                );
            })}
        </nav>
    );
}

function StepLink({
    completion,
    exact,
    forceActive = false,
    href,
    label,
    pathname,
}: {
    readonly completion: StepCompletion | null;
    readonly exact: boolean;
    readonly forceActive?: boolean;
    readonly href: string;
    readonly label: string;
    readonly pathname: string;
}) {
    const closeMobileNav = useCloseMobileNav();
    const active =
        forceActive ||
        (exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`));

    return (
        <StepCompletionTooltip state={completion}>
            <Link
                aria-current={active ? "page" : undefined}
                className="group relative flex min-h-11 gap-2 items-center px-2 text-sm font-bold rounded-lg hover:bg-blacks-50 transition-[background]"
                href={href}
                onClick={closeMobileNav}
            >
                <span
                    aria-hidden="true"
                    className={[
                        "h-5 w-1 rounded-full transition",
                        active ? "bg-orange-500" : "bg-transparent",
                    ].join(" ")}
                />
                <StepCompletionIcon state={completion} />
                <span className="truncate">{label}</span>
            </Link>
        </StepCompletionTooltip>
    );
}

function DecisionsSubmenu({
    basePath,
    concessionaireSelectionDecisions,
    decisionsNav,
    pathname,
    stepCompletion,
}: {
    readonly basePath: string;
    readonly concessionaireSelectionDecisions: readonly ConcessionaireSelectionDecisionNavItem[];
    readonly decisionsNav: DecisionsNav;
    readonly pathname: string;
    readonly stepCompletion: ProcedureStepCompletion;
}) {
    const t = useTranslator();

    return (
        <div className="flex flex-col gap-1 pl-6">
            {decisionsNav.openingDecisionPath && (
                <DecisionLink
                    completion={stepCompletion.openingDecision}
                    href={decisionsNav.openingDecisionPath}
                    label={t(
                        decisionsNav.isRepeat
                            ? str.procedures.detail.nav.repeatOpeningDecision
                            : str.procedures.detail.nav.openingDecision,
                    )}
                    pathname={pathname}
                />
            )}
            {decisionsNav.amendmentDecisions.map((decision, index) => (
                <DecisionLink
                    completion={
                        stepCompletion.amendmentDecisionsById[
                            decision.amendmentDecisionId
                        ] ?? null
                    }
                    href={`${basePath}/amendment-decision/${decision.amendmentDecisionId}`}
                    key={decision.amendmentDecisionId}
                    label={t(
                        str.procedures.detail.nav.amendmentDecisionNumbered,
                        { number: index + 1 },
                    )}
                    pathname={pathname}
                />
            ))}
            {concessionaireSelectionDecisions.map((decision) => (
                <DecisionLink
                    completion={
                        stepCompletion.concessionaireSelectionDecisionsById[
                            decision.id
                        ] ?? null
                    }
                    href={`${basePath}/concessionaire-selection-decision/${decision.id}`}
                    key={decision.id}
                    label={t(
                        selectionDecisionLabelKeywordByKind[decision.kind],
                    )}
                    pathname={pathname}
                    tone="success"
                />
            ))}
            {decisionsNav.terminationDecisionPath && (
                <DecisionLink
                    completion={stepCompletion.terminationDecision}
                    href={decisionsNav.terminationDecisionPath}
                    label={t(str.procedures.detail.nav.terminationDecision)}
                    pathname={pathname}
                    tone="destructive"
                />
            )}
        </div>
    );
}

const decisionLinkTones = {
    default: { link: "hover:bg-blacks-50", marker: "bg-orange-500" },
    destructive: {
        link: "text-destructive hover:bg-destructive/10",
        marker: "bg-destructive",
    },
    success: {
        link: "text-success-900 hover:bg-success-400/20",
        marker: "bg-success-900",
    },
} as const;

function DecisionLink({
    completion,
    href,
    label,
    pathname,
    tone = "default",
}: {
    readonly completion: StepCompletion | null;
    readonly href: string;
    readonly label: string;
    readonly pathname: string;
    readonly tone?: keyof typeof decisionLinkTones;
}) {
    const closeMobileNav = useCloseMobileNav();
    const active = pathname === href;
    const toneClasses = decisionLinkTones[tone];

    return (
        <StepCompletionTooltip state={completion}>
            <Link
                aria-current={active ? "page" : undefined}
                className={[
                    "group relative flex min-h-9 gap-2 items-center px-2 py-1.5 text-sm font-medium rounded-lg transition-[background]",
                    toneClasses.link,
                ].join(" ")}
                href={href}
                onClick={closeMobileNav}
            >
                <span
                    aria-hidden="true"
                    className={[
                        "h-4 w-1 shrink-0 rounded-full transition",
                        active ? toneClasses.marker : "bg-transparent",
                    ].join(" ")}
                />
                <StepCompletionIcon state={completion} />
                {/* Decision names are long and a clipped one reads as a
                    different decision, so the label wraps instead. */}
                <span>{label}</span>
            </Link>
        </StepCompletionTooltip>
    );
}

function PublicationSubmenu({
    basePath,
    completion,
    pathname,
    publicationNav,
}: {
    readonly basePath: string;
    readonly completion: StepCompletion | null;
    readonly pathname: string;
    readonly publicationNav: PublicationFormNavView;
}) {
    const t = useTranslator();
    const closeMobileNav = useCloseMobileNav();
    const sectionsPathPrefix = publicationFormSectionPath(
        basePath,
        publicationNav.publicationId,
        "",
    );
    const isSectionActive = pathname.startsWith(sectionsPathPrefix);
    const [open, setOpen] = useState(isSectionActive);

    useEffect(() => {
        if (isSectionActive) {
            setOpen(true);
        }
    }, [isSectionActive]);

    return (
        <Collapsible
            className="flex flex-col gap-1 pl-6"
            onOpenChange={setOpen}
            open={open}
        >
            <StepCompletionTooltip state={completion}>
                <CollapsibleTrigger className="group flex min-h-9 gap-2 items-center px-2 py-1 text-muted-foreground text-xs font-semibold uppercase rounded-lg cursor-pointer hover:bg-blacks-50 transition-[background]">
                    <StepCompletionIcon state={completion} />
                    <span className="grow text-left">
                        {t(publicationNav.formTitleKeyword)}
                    </span>
                    <IconChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 transition-transform group-data-panel-open:rotate-180"
                    />
                </CollapsibleTrigger>
            </StepCompletionTooltip>
            <CollapsiblePanel className="flex flex-col gap-1">
                <TooltipProvider>
                    {publicationNav.sections.map((section) => {
                        const href = publicationFormSectionPath(
                            basePath,
                            publicationNav.publicationId,
                            section.id,
                        );
                        const active = pathname === href;
                        const name = withPointNumber(
                            t(section.labelKeyword as Keyword),
                            section.pointNumber,
                        );

                        return (
                            <Tooltip key={section.id}>
                                <TooltipTrigger
                                    render={
                                        <Link
                                            aria-current={
                                                active ? "page" : undefined
                                            }
                                            className="group relative flex min-h-9 gap-2 items-center px-2 text-sm font-medium rounded-lg hover:bg-blacks-50 transition-[background]"
                                            href={href}
                                            onClick={closeMobileNav}
                                        />
                                    }
                                >
                                    <span
                                        aria-hidden="true"
                                        className={[
                                            "h-4 w-1 rounded-full transition",
                                            active
                                                ? "bg-orange-500"
                                                : "bg-transparent",
                                        ].join(" ")}
                                    />
                                    <span className="truncate">{name}</span>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                    {name}
                                </TooltipContent>
                            </Tooltip>
                        );
                    })}
                </TooltipProvider>
            </CollapsiblePanel>
        </Collapsible>
    );
}
