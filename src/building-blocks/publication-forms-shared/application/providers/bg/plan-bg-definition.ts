import { cultureTypes } from "../../../../domain/culture-type";
import { answerKey } from "../../../domain/publication-form-answers";
import type {
    PublicationFormFieldBinding,
    PublicationFormRepeatableBinding,
} from "../../../domain/publication-form-binding";
import type {
    PublicationFormPage,
    PublicationFormPageLayout,
} from "../../../domain/publication-form-page-layout";
import { validatePageLayout } from "../../../domain/publication-form-pages";
import type { PublicationFormRule } from "../../../domain/publication-form-rule";
import {
    type PublicationFormChild,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
    publicationFormNomenclatureSources,
} from "../../../domain/publication-form-schema";
import { collectPredicateFieldIds } from "../../../domain/publication-form-visibility";
import type {
    BgDefinitionSource,
    BgLocalizedText,
    BgNodeSource,
    BgPageLayoutSource,
    BgRuleSource,
    BgSectionSource,
} from "./definition-source";
import type { BgFormDefinition } from "./definitions/bg-form-definition";

export const bgFormKeywordPrefix = "str_bg_form_";

const rootInstancePath = "0";

const nomenclatureSources = new Set<string>(publicationFormNomenclatureSources);

// A dotted decimal point, as the specifications number their points. Deliberately
// excludes the letter-suffixed tab ids the UI structure adds ("2-a"), which name
// no point and must never be shown as one.
const specPointNumberPattern = /^\d+(?:\.\d+)*$/;

export interface BgDefinitionPlan {
    readonly definition: BgFormDefinition;
    // Keyword → per-locale seed text, for the keyword registry and the language
    // catalogues.
    readonly keywordEntries: ReadonlyMap<string, BgLocalizedText>;
}

export interface BgDefinitionPlanResult {
    readonly errors: readonly string[];
    readonly plan: BgDefinitionPlan | null;
}

// Keyword segments are restricted to word characters so a catalogue key stays
// readable; ids that collide once sanitized are reported rather than silently
// merged onto one translation.
function sanitizeKeywordSegment(value: string): string {
    return value.replaceAll(/[^A-Za-z0-9]+/g, "_");
}

export function bgFormCode(formKey: string): string {
    return formKey.includes(":")
        ? formKey.slice(formKey.indexOf(":") + 1)
        : formKey;
}

// The keyword's own form segment. A form key may carry dashes
// (`bg:zk-concession-award-notice`), which a catalogue key may not, so it is
// sanitized like every other segment; a single-word code such as `bgp001` is
// unchanged.
function bgFormKeywordSegment(formKey: string): string {
    return sanitizeKeywordSegment(bgFormCode(formKey));
}

export function bgNodeLabelKeyword(formKey: string, nodeId: string): string {
    return `${bgFormKeywordPrefix}${bgFormKeywordSegment(formKey)}_field_${sanitizeKeywordSegment(nodeId)}`;
}

export function bgSectionLabelKeyword(
    formKey: string,
    sectionId: string,
): string {
    return `${bgFormKeywordPrefix}${bgFormKeywordSegment(formKey)}_section_${sanitizeKeywordSegment(sectionId)}`;
}

export function bgRuleMessageKeyword(formKey: string, ruleId: string): string {
    return `${bgFormKeywordPrefix}${bgFormKeywordSegment(formKey)}_rule_${sanitizeKeywordSegment(ruleId)}`;
}

// A page title is its own copy: the left-menu entry a page authors need not read
// like the label of the section it opens, so it gets a keyword of its own rather
// than borrowing the section's.
export function bgPageTitleKeyword(formKey: string, pageId: string): string {
    return `${bgFormKeywordPrefix}${bgFormKeywordSegment(formKey)}_page_${sanitizeKeywordSegment(pageId)}`;
}

function childSections(section: BgSectionSource): readonly BgSectionSource[] {
    return section.children
        .filter(
            (child): child is { section: BgSectionSource } =>
                "section" in child,
        )
        .map((child) => child.section);
}

// The instance path a section's rows hang off: the root path, extended by one
// index for every repeatable ancestor above it. A binding on a repeatable group
// needs it to address the rows it fills.
function eachSection(
    sections: readonly BgSectionSource[],
    visit: (section: BgSectionSource, parentInstancePath: string) => void,
    parentInstancePath: string = rootInstancePath,
): void {
    for (const section of sections) {
        visit(section, parentInstancePath);

        eachSection(
            childSections(section),
            visit,
            section.repeatable === true
                ? `${parentInstancePath}.0`
                : parentInstancePath,
        );
    }
}

function hasBothLocales(text: BgLocalizedText | undefined): boolean {
    return (
        text !== undefined &&
        cultureTypes.every(
            (locale) =>
                typeof text[locale] === "string" &&
                text[locale].trim().length > 0,
        )
    );
}

function isBoundNode(source: BgNodeSource): boolean {
    return (
        source.bindingSourceId !== undefined ||
        source.bindingConstant !== undefined
    );
}

function buildNodeBinding(
    source: BgNodeSource,
): PublicationFormFieldBinding | null {
    const nodeKey = answerKey(source.id);

    if (source.bindingSourceId !== undefined) {
        return { nodeKey, sourceId: source.bindingSourceId };
    }

    if (source.bindingConstant !== undefined) {
        const appliesWhen = source.constraints?.visibleWhen;

        return {
            nodeKey,
            constant: source.bindingConstant,
            ...(appliesWhen ? { appliesWhen } : {}),
        };
    }

    return null;
}

function buildNode(source: BgNodeSource, formKey: string): PublicationFormNode {
    return {
        id: source.id,
        fieldType: source.fieldType,
        label: bgNodeLabelKeyword(formKey, source.id),
        ...(source.pointNumber !== undefined
            ? { pointNumber: source.pointNumber }
            : {}),
        repeatable: false,
        readOnly: isBoundNode(source),
        ...(source.hidden === true ? { hidden: true } : {}),
        ...(source.presetValue !== undefined
            ? { presetValue: source.presetValue }
            : {}),
        ...(source.options
            ? {
                  options: source.options.map((option) => ({
                      value: option.value,
                      label: option.label,
                      ...(option.disabled === true ? { disabled: true } : {}),
                      ...(option.visibleWhen
                          ? { visibleWhen: option.visibleWhen }
                          : {}),
                      ...(option.printOnly === true ? { printOnly: true } : {}),
                  })),
              }
            : {}),
        ...(source.nomenclature ? { nomenclature: source.nomenclature } : {}),
        ...(source.placeholder ? { placeholder: source.placeholder } : {}),
        ...(source.constraints ? { constraints: source.constraints } : {}),
    };
}

// Sections whose id already is the specification's point number carry it
// implicitly, which is why the ids were authored that way; the rest — repeatable
// groups and the tab layers — declare it or go unnumbered.
function sectionPointNumber(source: BgSectionSource): string | undefined {
    if (source.pointNumber !== undefined) {
        return source.pointNumber;
    }

    return specPointNumberPattern.test(source.id) ? source.id : undefined;
}

function buildSection(
    source: BgSectionSource,
    formKey: string,
): PublicationFormSection {
    const children: PublicationFormChild[] = source.children.map((child) =>
        "node" in child
            ? { kind: "node", nodeId: child.node }
            : {
                  kind: "section",
                  section: buildSection(child.section, formKey),
              },
    );

    // A bound group is read-only in the schema itself, not only through the
    // read-only overlay: the constraint evaluator materializes exactly the bound
    // rows for a read-only section, and it runs against this schema.
    const readOnly =
        source.readOnly === true || (source.bindings?.length ?? 0) > 0;

    const pointNumber = sectionPointNumber(source);

    return {
        id: source.id,
        label: bgSectionLabelKeyword(formKey, source.id),
        ...(pointNumber !== undefined ? { pointNumber } : {}),
        repeatable: source.repeatable === true,
        ...(source.hidden === true ? { hidden: true } : {}),
        ...(readOnly ? { readOnly: true } : {}),
        ...(source.maxInstances !== undefined
            ? { maxInstances: source.maxInstances }
            : {}),
        ...(source.visibleWhen ? { visibleWhen: source.visibleWhen } : {}),
        children,
    };
}

function buildRule(source: BgRuleSource, formKey: string): PublicationFormRule {
    return {
        ruleId: source.ruleId,
        mustHold: source.mustHold,
        messageKey: bgRuleMessageKeyword(formKey, source.ruleId),
        ...(source.anchorNodeId ? { anchorNodeId: source.anchorNodeId } : {}),
        ...(source.scopeSectionId
            ? { scopeSectionId: source.scopeSectionId }
            : {}),
        ...(source.severity ? { severity: source.severity } : {}),
    };
}

function buildPageLayout(
    layout: BgPageLayoutSource,
    formKey: string,
): PublicationFormPageLayout {
    return {
        formKey,
        pages: layout.pages.map(
            (page): PublicationFormPage => ({
                id: page.id,
                sectionId: page.sectionId,
                ...(page.title
                    ? { titleKey: bgPageTitleKeyword(formKey, page.id) }
                    : {}),
                // An authored empty list is preserved: it is the explicit "this
                // page has no tabs" that keeps a multi-subsection page stacked.
                ...(page.tabSectionIds !== undefined
                    ? { tabSectionIds: page.tabSectionIds }
                    : {}),
            }),
        ),
    };
}

// Checks everything the type system cannot express, then builds the schema,
// rules, bindings, read-only node ids, page layout and keyword seeds. Pure: the
// caller does all file IO.
export function planBgDefinition(
    source: BgDefinitionSource,
    layoutSource: BgPageLayoutSource,
): BgDefinitionPlanResult {
    const errors: string[] = [];
    const { formKey } = source;

    // Sections and fields number points out of one sequence, so a point claimed
    // twice is reported whichever kind claims it.
    const ownerByPointNumber = new Map<string, string>();

    const claimPointNumber = (pointNumber: string, owner: string): void => {
        const existing = ownerByPointNumber.get(pointNumber);

        if (existing !== undefined) {
            errors.push(
                `Point number "${pointNumber}" is claimed by both ${existing} and ${owner}.`,
            );

            return;
        }

        ownerByPointNumber.set(pointNumber, owner);
    };

    const nodesById = new Map<string, BgNodeSource>();
    for (const node of source.nodes) {
        if (nodesById.has(node.id)) {
            errors.push(`Duplicate node id "${node.id}".`);
        }
        nodesById.set(node.id, node);

        if (!hasBothLocales(node.label)) {
            errors.push(`Node "${node.id}" is missing a label locale.`);
        }

        if (
            node.bindingSourceId !== undefined &&
            node.bindingConstant !== undefined
        ) {
            errors.push(
                `Node "${node.id}" declares both a binding source and a binding constant.`,
            );
        }

        if (node.pointNumber !== undefined) {
            if (specPointNumberPattern.test(node.pointNumber)) {
                claimPointNumber(node.pointNumber, `field "${node.id}"`);
            } else {
                errors.push(
                    `Node "${node.id}" declares point number "${node.pointNumber}", which is not a dotted decimal point.`,
                );
            }
        }

        for (const option of node.options ?? []) {
            if (!hasBothLocales(option.label)) {
                errors.push(
                    `Option "${option.value}" of node "${node.id}" is missing a label locale.`,
                );
            }
        }

        if (
            node.nomenclature &&
            !nomenclatureSources.has(node.nomenclature.source)
        ) {
            errors.push(
                `Node "${node.id}" names unknown nomenclature "${node.nomenclature.source}".`,
            );
        }
    }

    const sectionsById = new Map<string, BgSectionSource>();
    const sectionIdByChildNodeId = new Map<string, string>();
    eachSection(source.sections, (section) => {
        if (sectionsById.has(section.id)) {
            errors.push(`Duplicate section id "${section.id}".`);
        }
        sectionsById.set(section.id, section);

        if (!hasBothLocales(section.label)) {
            errors.push(`Section "${section.id}" is missing a label locale.`);
        }

        if (
            section.pointNumber !== undefined &&
            !specPointNumberPattern.test(section.pointNumber)
        ) {
            errors.push(
                `Section "${section.id}" declares point number "${section.pointNumber}", which is not a dotted decimal point.`,
            );
        }

        const pointNumber = sectionPointNumber(section);

        if (pointNumber !== undefined) {
            claimPointNumber(pointNumber, `section "${section.id}"`);
        }

        for (const child of section.children) {
            if (!("node" in child)) {
                continue;
            }

            if (!nodesById.has(child.node)) {
                errors.push(
                    `Section "${section.id}" references unknown node "${child.node}".`,
                );

                continue;
            }

            const existing = sectionIdByChildNodeId.get(child.node);

            if (existing !== undefined) {
                errors.push(
                    `Node "${child.node}" is placed in both "${existing}" and "${section.id}".`,
                );

                continue;
            }

            sectionIdByChildNodeId.set(child.node, section.id);
        }
    });

    for (const node of source.nodes) {
        if (!sectionIdByChildNodeId.has(node.id)) {
            errors.push(
                `Node "${node.id}" is not placed in any section and would never render.`,
            );
        }

        const cascadeFromNodeId = node.nomenclature?.cascadeFromNodeId;

        if (cascadeFromNodeId === undefined) {
            continue;
        }

        if (!nodesById.has(cascadeFromNodeId)) {
            errors.push(
                `Node "${node.id}" cascades from unknown node "${cascadeFromNodeId}".`,
            );

            continue;
        }

        const owningSectionId = sectionIdByChildNodeId.get(node.id);
        const cascadeSectionId = sectionIdByChildNodeId.get(cascadeFromNodeId);

        if (
            owningSectionId === undefined ||
            cascadeSectionId === undefined ||
            owningSectionId !== cascadeSectionId
        ) {
            errors.push(
                `Node "${node.id}" cascades from "${cascadeFromNodeId}", which is not a sibling.`,
            );
        }
    }

    const referencedFieldIds = new Set<string>();
    for (const node of source.nodes) {
        if (node.constraints?.visibleWhen) {
            collectPredicateFieldIds(
                node.constraints.visibleWhen,
                referencedFieldIds,
            );
        }

        if (node.constraints?.requiredWhen) {
            collectPredicateFieldIds(
                node.constraints.requiredWhen,
                referencedFieldIds,
            );
        }

        for (const option of node.options ?? []) {
            if (option.visibleWhen) {
                collectPredicateFieldIds(
                    option.visibleWhen,
                    referencedFieldIds,
                );
            }
        }
    }
    eachSection(source.sections, (section) => {
        if (section.visibleWhen) {
            collectPredicateFieldIds(section.visibleWhen, referencedFieldIds);
        }
    });

    const ruleIds = new Set<string>();
    for (const rule of source.rules ?? []) {
        if (ruleIds.has(rule.ruleId)) {
            errors.push(`Duplicate rule id "${rule.ruleId}".`);
        }
        ruleIds.add(rule.ruleId);

        if (!hasBothLocales(rule.message)) {
            errors.push(`Rule "${rule.ruleId}" is missing a message locale.`);
        }

        collectPredicateFieldIds(rule.mustHold, referencedFieldIds);

        if (rule.anchorNodeId && !nodesById.has(rule.anchorNodeId)) {
            errors.push(
                `Rule "${rule.ruleId}" anchors to unknown node "${rule.anchorNodeId}".`,
            );
        }

        if (rule.scopeSectionId && !sectionsById.has(rule.scopeSectionId)) {
            errors.push(
                `Rule "${rule.ruleId}" is scoped to unknown section "${rule.scopeSectionId}".`,
            );
        }
    }

    for (const fieldId of referencedFieldIds) {
        if (!nodesById.has(fieldId)) {
            errors.push(`A predicate references unknown node "${fieldId}".`);
        }
    }

    const keywordEntries = new Map<string, BgLocalizedText>();
    const keywordOwners = new Map<string, string>();

    const claimKeyword = (
        keyword: string,
        owner: string,
        text: BgLocalizedText,
    ): void => {
        const existing = keywordOwners.get(keyword);

        if (existing !== undefined && existing !== owner) {
            errors.push(
                `Keyword "${keyword}" is claimed by both "${existing}" and "${owner}".`,
            );

            return;
        }

        keywordOwners.set(keyword, owner);
        keywordEntries.set(keyword, text);
    };

    for (const node of source.nodes) {
        claimKeyword(
            bgNodeLabelKeyword(formKey, node.id),
            `node:${node.id}`,
            node.label,
        );
    }
    eachSection(source.sections, (section) => {
        claimKeyword(
            bgSectionLabelKeyword(formKey, section.id),
            `section:${section.id}`,
            section.label,
        );
    });
    for (const rule of source.rules ?? []) {
        claimKeyword(
            bgRuleMessageKeyword(formKey, rule.ruleId),
            `rule:${rule.ruleId}`,
            rule.message,
        );
    }
    for (const page of layoutSource.pages) {
        if (!page.title) {
            continue;
        }

        if (!hasBothLocales(page.title)) {
            errors.push(`Page "${page.id}" is missing a title locale.`);

            continue;
        }

        claimKeyword(
            bgPageTitleKeyword(formKey, page.id),
            `page:${page.id}`,
            page.title,
        );
    }

    const schema: PublicationFormSchema = {
        formKey,
        providerVersion: source.version,
        sections: source.sections.map((section) =>
            buildSection(section, formKey),
        ),
        nodes: Object.fromEntries(
            source.nodes.map((node) => [node.id, buildNode(node, formKey)]),
        ),
        ...(source.rules && source.rules.length > 0
            ? { rules: source.rules.map((rule) => buildRule(rule, formKey)) }
            : {}),
    };

    const pageLayout = buildPageLayout(layoutSource, formKey);

    const rootSectionIds = new Set(
        source.sections.map((section) => section.id),
    );
    for (const page of layoutSource.pages) {
        if (
            sectionsById.has(page.sectionId) &&
            !rootSectionIds.has(page.sectionId)
        ) {
            errors.push(
                `Page "${page.id}" names non-root section "${page.sectionId}" as its left-menu entry.`,
            );
        }
    }

    errors.push(...validatePageLayout(schema, pageLayout));

    const repeatableBindings: PublicationFormRepeatableBinding[] = [];
    eachSection(source.sections, (section, parentInstancePath) => {
        if (!section.bindings || section.bindings.length === 0) {
            return;
        }

        if (section.repeatable !== true) {
            errors.push(
                `Section "${section.id}" declares bindings but is not repeatable.`,
            );

            return;
        }

        for (const binding of section.bindings) {
            if (sectionIdByChildNodeId.get(binding.nodeId) !== section.id) {
                errors.push(
                    `Section "${section.id}" binds "${binding.nodeId}", which is not one of its child nodes.`,
                );

                continue;
            }

            repeatableBindings.push({
                sectionId: section.id,
                parentInstancePath,
                nodeId: binding.nodeId,
                sourceId: binding.sourceId,
                ...(binding.omitWhenEmpty === true
                    ? { omitWhenEmpty: true }
                    : {}),
            });
        }
    });

    const bindings: PublicationFormFieldBinding[] = [
        ...source.nodes
            .map(buildNodeBinding)
            .filter((binding) => binding !== null),
        ...repeatableBindings,
    ];

    const readOnlyNodeIds = [
        ...new Set([
            ...source.nodes.filter(isBoundNode).map((node) => node.id),
            ...repeatableBindings.map((binding) => binding.nodeId),
        ]),
    ];

    if (errors.length > 0) {
        return { errors, plan: null };
    }

    return {
        errors,
        plan: {
            definition: {
                formKey,
                version: source.version,
                title: source.title,
                schema,
                pageLayout,
                bindings,
                readOnlyNodeIds,
            },
            keywordEntries,
        },
    };
}
