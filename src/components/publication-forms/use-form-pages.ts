import { useMemo } from "react";

import type { ResultError } from "@/building-blocks/domain/result";
import {
    buildNodePageIndex,
    findSection,
    type PublicationFormAnswers,
    type PublicationFormPageLayout,
    type PublicationFormResolvedLayout,
    type PublicationFormResolvedPage,
    type PublicationFormSchema,
    parseAnswerKey,
    resolvePageLayout,
} from "@/building-blocks/publication-forms-shared/domain";

import { isSectionVisible } from "./use-form-visibility";

export interface FormPagesModel {
    readonly resolvedLayout: PublicationFormResolvedLayout;
    readonly errorCountByPage: Readonly<Record<string, number>>;
}

export function useFormPages(
    schema: PublicationFormSchema,
    pageLayout: PublicationFormPageLayout | undefined,
    error: ResultError | null | undefined,
): FormPagesModel {
    return useMemo(() => {
        const resolvedLayout = resolvePageLayout(schema, pageLayout);
        const nodePageIndex = buildNodePageIndex(schema, resolvedLayout);
        const errorCountByPage: Record<string, number> = {};

        for (const issue of error?.issues ?? []) {
            const firstSegment = issue.path[0];

            if (typeof firstSegment !== "string") {
                continue;
            }

            const { nodeId } = parseAnswerKey(
                firstSegment as `${string}#${string}`,
            );
            const pageId = nodePageIndex[nodeId];

            if (pageId) {
                errorCountByPage[pageId] = (errorCountByPage[pageId] ?? 0) + 1;
            }
        }

        return { resolvedLayout, errorCountByPage };
    }, [schema, pageLayout, error]);
}

// Keeps only the wizard pages whose section is currently visible. A page with
// several sections (the fallback single-page layout) stays as long as any one
// of them is visible, so nothing is ever fully hidden by accident.
export function selectVisiblePages(
    schema: PublicationFormSchema,
    pages: readonly PublicationFormResolvedPage[],
    answers: PublicationFormAnswers,
    presetValues?: Readonly<Record<string, string>>,
): readonly PublicationFormResolvedPage[] {
    return pages.filter((page) =>
        page.sectionIds.some((sectionId) => {
            const section = findSection(schema, sectionId);

            return (
                !section ||
                isSectionVisible(section, answers, undefined, presetValues)
            );
        }),
    );
}
