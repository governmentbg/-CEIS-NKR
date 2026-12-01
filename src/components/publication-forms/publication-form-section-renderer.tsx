"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

import type { Keyword } from "@/building-blocks/application/localization-client";
import { useTranslator } from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import {
    collectPresetValues,
    collectSectionNodeIds,
    type PublicationFormAnswers,
    type PublicationFormBoundFieldSource,
    type PublicationFormNavigationStep,
    type PublicationFormPageLayout,
    type PublicationFormSchema,
    parseAnswerKey,
    selectPublicationFormNavigationTargets,
    selectTabSections,
    selectVisibleChildSections,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { FormErrorProvider } from "@/components/forms/form-error-context";
import { cn } from "@/components/lib/utils";
import { NodeIdVisibilityProvider } from "./node-id-visibility";
import { PublicationFormStateProvider } from "./publication-form-context";
import { PublicationFormNodeField } from "./publication-form-node";
import { PublicationFormSectionView } from "./publication-form-section";
import { PublicationFormStepPager } from "./publication-form-step-pager";
import { PublicationFormTabs } from "./publication-form-tabs";
import { useClientValidation } from "./use-client-validation";
import { usePublicationFormAnswers } from "./use-publication-form-answers";

interface PublicationFormSectionRendererProps {
    readonly schema: PublicationFormSchema;
    readonly sectionId: string;
    // Route the form's sections hang off, one path segment above `sectionId`.
    readonly sectionBasePath: string;
    readonly answers: PublicationFormAnswers;
    // Answer keys the app owns; the fields they name render locked in that row.
    readonly readOnlyNodeKeys?: readonly string[];
    readonly boundFieldSources?: Readonly<
        Partial<Record<string, PublicationFormBoundFieldSource>>
    >;
    readonly onAnswersChange?: (answers: PublicationFormAnswers) => void;
    readonly error?: ResultError | null;
    readonly disabled?: boolean;
    // Names which of this section's descendants render as tabs. Omitted — as it
    // is for the derived eForms layout — the implicit rule below applies.
    readonly pageLayout?: PublicationFormPageLayout;
}

const rootInstancePath = "0";
const emptySectionIdSet: ReadonlySet<string> = new Set();
const tabQueryParameter = "tab";
const emptyBoundFieldSources = {};

function stepHref(
    sectionBasePath: string,
    step: PublicationFormNavigationStep,
): string {
    const sectionHref = `${sectionBasePath}/${encodeURIComponent(step.sectionId)}`;

    return step.tabId === null
        ? sectionHref
        : `${sectionHref}?${tabQueryParameter}=${encodeURIComponent(step.tabId)}`;
}

export function PublicationFormSectionRenderer({
    schema,
    sectionId,
    sectionBasePath,
    answers: initialAnswers,
    readOnlyNodeKeys,
    boundFieldSources = emptyBoundFieldSources,
    onAnswersChange,
    error = null,
    disabled = false,
    pageLayout,
}: PublicationFormSectionRendererProps) {
    const t = useTranslator();
    const searchParams = useSearchParams();
    const presetValues = useMemo(() => collectPresetValues(schema), [schema]);
    const lockedKeys = useMemo(
        () => new Set(readOnlyNodeKeys ?? []),
        [readOnlyNodeKeys],
    );
    const { answers, state } = usePublicationFormAnswers({
        schema,
        initialAnswers,
        nodes: schema.nodes,
        presetValues,
        readOnlyNodeKeys: lockedKeys,
        boundFieldSources,
        disabled,
        onAnswersChangeAction: onAnswersChange,
    });
    const mergedError = useClientValidation(schema, answers, error);
    const selectedTabId = searchParams.get(tabQueryParameter);

    const rootSection = schema.sections.find(
        (section) => section.id === sectionId,
    );

    const childInstancePath = rootSection?.repeatable
        ? `${rootInstancePath}.0`
        : rootInstancePath;

    const namedTabSectionIds = useMemo(
        () =>
            pageLayout?.pages.find((page) => page.sectionId === sectionId)
                ?.tabSectionIds,
        [pageLayout, sectionId],
    );

    const visibleChildSections = useMemo(
        () =>
            rootSection
                ? selectVisibleChildSections(
                      rootSection,
                      answers,
                      childInstancePath,
                  )
                : [],
        [rootSection, answers, childInstancePath],
    );

    // Where the page names its tabs, those sections — and only those — become
    // the tab strip, in the named order; any other visible child section renders
    // stacked above it rather than being dropped.
    const { tabSections, stackedSections, showTabs } = useMemo(
        () => selectTabSections(visibleChildSections, namedTabSectionIds),
        [visibleChildSections, namedTabSectionIds],
    );

    const activeSection = showTabs
        ? (tabSections.find((section) => section.id === selectedTabId) ??
          tabSections[0])
        : undefined;

    const activeTabId = activeSection?.id ?? null;

    const { previous, next } = useMemo(
        () =>
            selectPublicationFormNavigationTargets(
                schema,
                answers,
                pageLayout,
                { sectionId, tabId: activeTabId },
            ),
        [schema, answers, pageLayout, sectionId, activeTabId],
    );

    if (!rootSection) {
        return null;
    }

    const errorNodeIds = new Set(
        (mergedError?.issues ?? [])
            .map((issue) => issue.path[0])
            .filter((segment): segment is string => typeof segment === "string")
            .map(
                (segment) =>
                    parseAnswerKey(segment as `${string}#${string}`).nodeId,
            ),
    );

    const tabHasError = (section: (typeof tabSections)[number]): boolean =>
        errorNodeIds.size > 0 &&
        collectSectionNodeIds(
            section,
            answers,
            childInstancePath,
            presetValues,
        ).some((nodeId) => errorNodeIds.has(nodeId));

    // The page's own fields and its stacked sections render in the order the
    // definition authored them, so a field the specification numbers as a point of
    // its own — "3.1", sitting between sections "3" numbers as 3.2 and 3.4 — is
    // read where its number says it is. Consecutive fields share one group, which
    // keeps them spaced as a field list rather than as sections.
    function orderedBlocks(): readonly React.ReactNode[] {
        if (!rootSection) {
            return [];
        }

        const stackedSectionIds = new Set(
            stackedSections.map((section) => section.id),
        );
        const blocks: React.ReactNode[] = [];
        let fields: React.ReactNode[] = [];

        const flushFields = (): void => {
            if (fields.length === 0) {
                return;
            }

            blocks.push(
                <div
                    className="flex flex-col gap-4"
                    key={`fields-${blocks.length}`}
                >
                    {fields}
                </div>,
            );
            fields = [];
        };

        for (const child of rootSection.children) {
            if (child.kind === "node") {
                const node = schema.nodes[child.nodeId];

                if (node) {
                    fields.push(
                        <PublicationFormNodeField
                            instancePath={childInstancePath}
                            key={`${child.nodeId}#${childInstancePath}`}
                            node={node}
                        />,
                    );
                }

                continue;
            }

            if (!stackedSectionIds.has(child.section.id)) {
                continue;
            }

            flushFields();
            blocks.push(
                <PublicationFormSectionView
                    instancePath={childInstancePath}
                    isRenderRoot
                    key={child.section.id}
                    pageRootSectionIds={emptySectionIdSet}
                    schema={schema}
                    section={child.section}
                />,
            );
        }

        flushFields();

        return blocks;
    }

    return (
        <FormErrorProvider value={mergedError}>
            <NodeIdVisibilityProvider formKey={schema.formKey}>
                <PublicationFormStateProvider value={state}>
                    <div
                        className={cn(
                            "flex flex-col gap-6",
                            // Clears the floating pager, which would otherwise
                            // cover the last row of a section scrolled to its end.
                            (previous || next) && "pb-20",
                        )}
                    >
                        {orderedBlocks()}
                        {activeSection !== undefined && (
                            <PublicationFormTabs
                                activeId={activeSection.id}
                                tabs={tabSections.map((section) => ({
                                    id: section.id,
                                    label: withPointNumber(
                                        t(section.label as Keyword),
                                        section.pointNumber,
                                    ),
                                    href: stepHref(sectionBasePath, {
                                        sectionId,
                                        tabId: section.id,
                                    }),
                                    hasError: tabHasError(section),
                                }))}
                            />
                        )}
                        {activeSection !== undefined ? (
                            <PublicationFormSectionView
                                hideTitle
                                instancePath={childInstancePath}
                                isRenderRoot
                                key={activeSection.id}
                                pageRootSectionIds={emptySectionIdSet}
                                schema={schema}
                                section={activeSection}
                            />
                        ) : (
                            tabSections.map((section) => (
                                <PublicationFormSectionView
                                    instancePath={childInstancePath}
                                    isRenderRoot
                                    key={section.id}
                                    pageRootSectionIds={emptySectionIdSet}
                                    schema={schema}
                                    section={section}
                                />
                            ))
                        )}
                        <PublicationFormStepPager
                            nextHref={
                                next ? stepHref(sectionBasePath, next) : null
                            }
                            previousHref={
                                previous
                                    ? stepHref(sectionBasePath, previous)
                                    : null
                            }
                        />
                    </div>
                </PublicationFormStateProvider>
            </NodeIdVisibilityProvider>
        </FormErrorProvider>
    );
}
