"use client";

import { useMemo, useState } from "react";

import type { Keyword } from "@/building-blocks/application/localization-client";
import { useTranslator } from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import {
    collectPresetValues,
    findSection,
    type PublicationFormAnswers,
    type PublicationFormBoundFieldSource,
    type PublicationFormPageLayout,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared/domain";
import { FormErrorProvider } from "@/components/forms/form-error-context";
import { NodeIdVisibilityProvider } from "./node-id-visibility";
import { PublicationFormStateProvider } from "./publication-form-context";
import {
    PublicationFormPager,
    type PublicationFormStep,
} from "./publication-form-pager";
import { PublicationFormSectionView } from "./publication-form-section";
import { useClientValidation } from "./use-client-validation";
import { selectVisiblePages, useFormPages } from "./use-form-pages";
import { usePublicationFormAnswers } from "./use-publication-form-answers";

interface PublicationFormRendererProps {
    readonly schema: PublicationFormSchema;
    readonly pageLayout?: PublicationFormPageLayout;
    readonly answers: PublicationFormAnswers;
    // Answer keys the app owns; the fields they name render locked in that row.
    readonly readOnlyNodeKeys?: readonly string[];
    readonly boundFieldSources?: Readonly<
        Partial<Record<string, PublicationFormBoundFieldSource>>
    >;
    readonly onAnswersChange?: (answers: PublicationFormAnswers) => void;
    readonly error?: ResultError | null;
    readonly disabled?: boolean;
}

const rootInstancePath = "0";
const emptyBoundFieldSources = {};

export function PublicationFormRenderer({
    schema,
    pageLayout,
    answers: initialAnswers,
    readOnlyNodeKeys,
    boundFieldSources = emptyBoundFieldSources,
    onAnswersChange,
    error = null,
    disabled = false,
}: PublicationFormRendererProps) {
    const t = useTranslator();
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
    const [currentIndex, setCurrentIndex] = useState(0);

    const mergedError = useClientValidation(schema, answers, error);

    const { resolvedLayout, errorCountByPage } = useFormPages(
        schema,
        pageLayout,
        mergedError,
    );

    const visiblePages = useMemo(
        () =>
            selectVisiblePages(
                schema,
                resolvedLayout.pages,
                answers,
                presetValues,
            ),
        [schema, resolvedLayout.pages, answers, presetValues],
    );

    const steps: PublicationFormStep[] = visiblePages.map((page) => {
        const firstSectionId = page.sectionIds[0];
        const section = firstSectionId
            ? findSection(schema, firstSectionId)
            : null;

        let title = "";
        if (page.titleKey) {
            title = t(page.titleKey as Keyword);
        } else if (section) {
            title = t(section.label as Keyword);
        }

        return {
            id: page.id,
            title,
            errorCount: errorCountByPage[page.id] ?? 0,
        };
    });

    const safeIndex = Math.max(
        0,
        Math.min(currentIndex, visiblePages.length - 1),
    );
    const currentPage = visiblePages[safeIndex];

    return (
        <FormErrorProvider value={mergedError}>
            <NodeIdVisibilityProvider formKey={schema.formKey}>
                <PublicationFormStateProvider value={state}>
                    <div className="flex flex-col gap-6">
                        <PublicationFormPager
                            steps={steps}
                            currentIndex={safeIndex}
                            onSelect={setCurrentIndex}
                            onPrevious={() =>
                                setCurrentIndex((index) =>
                                    Math.max(0, index - 1),
                                )
                            }
                            onNext={() =>
                                setCurrentIndex((index) =>
                                    Math.min(
                                        visiblePages.length - 1,
                                        index + 1,
                                    ),
                                )
                            }
                        />
                        <div className="flex flex-col gap-8">
                            {currentPage?.sectionIds.map((sectionId) => {
                                const section = findSection(schema, sectionId);

                                if (!section) {
                                    return null;
                                }

                                return (
                                    <PublicationFormSectionView
                                        key={section.id}
                                        schema={schema}
                                        section={section}
                                        instancePath={rootInstancePath}
                                        pageRootSectionIds={
                                            resolvedLayout.pageRootSectionIds
                                        }
                                        isRenderRoot
                                    />
                                );
                            })}
                        </div>
                    </div>
                </PublicationFormStateProvider>
            </NodeIdVisibilityProvider>
        </FormErrorProvider>
    );
}
