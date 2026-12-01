"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { withPointNumber } from "@/building-blocks/publication-forms-shared/domain";
import type { PublicationFormNavView } from "@/building-blocks/publication-forms-shared/presentation";
import { NavSubmenu } from "@/components/common/nav-submenu";
import {
    type StepCompletion,
    StepCompletionIcon,
    StepCompletionTooltip,
} from "@/components/common/step-completion";
import { useCloseMobileNav } from "@/components/mobile-nav-context";
import type { ConcessionStepCompletion } from "../../application/get-concession-step-completion/concession-step-completion-rules";
import { resolveConcessionManagementEntry } from "../../domain/concession-management-entry";
import type { ConcessionStatus } from "../../domain/concession-status";
import { concessionFormsStepKeyword } from "../concession-forms-step-keyword";

interface NavItem {
    readonly group: "steps" | "management";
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
    concessionPublicationId: string,
    sectionId: string,
): string {
    return `${basePath}/publication-form/${concessionPublicationId}/${sectionId}`;
}

export function ConcessionStepNav({
    basePath,
    executionInfoSubmenu,
    isAmendment,
    law,
    origin,
    publicationNavs,
    showExecutionInfo = false,
    showTerminationInfo = false,
    status,
    stepCompletion,
}: {
    readonly basePath: string;
    // The open report's pages, drawn under the execution information entry.
    // The workspace layout's route slot supplies it only while a report is on
    // screen, so this menu never loads a report itself.
    readonly executionInfoSubmenu?: React.ReactNode;
    readonly isAmendment: boolean;
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
    readonly publicationNavs?: readonly PublicationFormNavView[];
    // Whether the concession files yearly execution information: decided by
    // the layout from the feature's own rule, so this menu never learns it.
    readonly showExecutionInfo?: boolean;
    readonly showTerminationInfo?: boolean;
    readonly status: ConcessionStatus;
    readonly stepCompletion: ConcessionStepCompletion;
}) {
    const t = useTranslator();
    const pathname = usePathname();

    // The management group has one status-dependent child: the publishing page
    // until the concession opens, the lifecycle page from then on. Both routes
    // redirect to each other, so the menu and the pages follow one rule.
    const managementEntry = resolveConcessionManagementEntry({
        status,
        isAmendment,
    });

    const items: readonly NavItem[] = [
        {
            group: "steps",
            exact: true,
            href: basePath,
            label: t(str.concessions.detail.nav.basic),
            completion: stepCompletion.basicData,
        },
        {
            group: "steps",
            exact: false,
            href: `${basePath}/documents`,
            label: t(str.concessions.detail.nav.documents),
            completion: stepCompletion.documents,
        },
        {
            group: "steps",
            exact: false,
            href: `${basePath}/publication-form`,
            label: t(concessionFormsStepKeyword(law, origin)),
            completion: stepCompletion.publicationForms,
        },
        managementEntry === "publication"
            ? {
                  group: "management",
                  groupLabel: t(str.concessions.detail.nav.management),
                  exact: false,
                  href: `${basePath}/publication`,
                  label: t(str.concessions.detail.nav.publication),
                  completion: stepCompletion.publication,
              }
            : {
                  group: "management",
                  groupLabel: t(str.concessions.detail.nav.management),
                  exact: false,
                  href: `${basePath}/management`,
                  label: t(str.concessions.detail.nav.concession),
                  completion: null,
              },
        // Independently gated by !isAmendment alone: unlike the entry above,
        // subcontracting data carries no status switch and must not appear at
        // all in an amendment view (docs/adr/0025-concession-subcontractors.md).
        ...(isAmendment
            ? []
            : [
                  {
                      group: "management" as const,
                      groupLabel: t(str.concessions.detail.nav.management),
                      exact: false,
                      href: `${basePath}/subcontractors`,
                      label: t(str.concessions.detail.nav.subcontractors),
                      completion: null,
                  },
              ]),
        ...(showExecutionInfo
            ? [
                  {
                      group: "management" as const,
                      groupLabel: t(str.concessions.detail.nav.management),
                      exact: false,
                      href: `${basePath}/execution-info`,
                      label: t(str.concessions.executionInfo.navLabel),
                      completion: null,
                  },
              ]
            : []),
        ...(showTerminationInfo
            ? [
                  {
                      group: "management" as const,
                      groupLabel: t(str.concessions.detail.nav.management),
                      exact: false,
                      href: `${basePath}/termination-info`,
                      label: t(str.concessions.terminationInfo.navLabel),
                      completion: null,
                  },
              ]
            : []),
    ];

    return (
        <nav
            aria-label={t(str.concessions.detail.nav.label)}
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
                                href={item.href}
                                label={item.label}
                                pathname={pathname}
                            />
                        </div>
                        {item.href === `${basePath}/publication-form` &&
                            publicationNavs
                                ?.filter((nav) => nav.sections.length > 0)
                                .map((nav) => (
                                    <NavSubmenu
                                        activePathPrefix={publicationFormSectionPath(
                                            basePath,
                                            nav.publicationId,
                                            "",
                                        )}
                                        completion={
                                            stepCompletion.publicationFormsById[
                                                nav.publicationId
                                            ] ?? null
                                        }
                                        items={nav.sections.map((section) => ({
                                            href: publicationFormSectionPath(
                                                basePath,
                                                nav.publicationId,
                                                section.id,
                                            ),
                                            label: withPointNumber(
                                                t(
                                                    section.labelKeyword as Keyword,
                                                ),
                                                section.pointNumber,
                                            ),
                                        }))}
                                        key={nav.publicationId}
                                        title={t(nav.formTitleKeyword)}
                                    />
                                ))}
                        {item.href === `${basePath}/execution-info` &&
                            executionInfoSubmenu}
                    </div>
                );
            })}
        </nav>
    );
}

function StepLink({
    completion,
    exact,
    href,
    label,
    pathname,
}: {
    readonly completion: StepCompletion | null;
    readonly exact: boolean;
    readonly href: string;
    readonly label: string;
    readonly pathname: string;
}) {
    const closeMobileNav = useCloseMobileNav();
    const active = exact
        ? pathname === href
        : pathname === href || pathname.startsWith(`${href}/`);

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
