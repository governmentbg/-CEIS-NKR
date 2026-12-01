import "server-only";

import { parseDecimalInput } from "../../../../../application/format";
import {
    type PublicationFormAnswers,
    parseAnswerKey,
} from "../../../../domain/publication-form-answers";
import { deriveInstanceIdentifier } from "../../../../domain/publication-form-reference-options";
import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type VisibilityContext,
    type VisibilityPredicate,
} from "../../../../domain/publication-form-visibility";
import { noticeLanguage } from "../notice-language";
import type {
    EformsSerializationField,
    EformsSerializationModel,
} from "../sdk/load-serialization-model";
import { toEformsDateValue, toEformsTimeValue } from "./date-format";
import {
    attributeNameFromXPath,
    expandSteps,
    nodeChain,
    type UblElement,
    type XPathStep,
} from "./xpath-tree";

interface FieldOccurrence {
    readonly fieldId: string;
    readonly field: EformsSerializationField;
    readonly instancePath: string;
    readonly values: readonly string[];
}

// A hidden field the SDK prefills with a fixed value (notice-type
// `_presetValue`), plus the sibling fields of its form group: whenever a
// sibling is answered the group materializes in the notice, and the preset
// must be emitted with it (e.g. BT-09(b) requires its BT-09(a) "CrossBorderLaw"
// identifier for the notice to be valid).
export interface EformsPresetField {
    readonly fieldId: string;
    readonly value: string;
    readonly siblingFieldIds: readonly string[];
}

const structKey = (tag: string): string => `${tag}::struct`;

// `currencyID` is a required attribute on every UBL amount, so an amount without
// it is XSD-invalid and rejected on upload. Until the form captures a currency
// per amount, an unanswered one falls back to the euro (Bulgaria's currency).
const fallbackCurrency = "EUR";

function createElement(
    tag: string,
    order: number,
    mergeKey: string,
    insertionIndex: number,
): UblElement {
    return {
        tag,
        order,
        attributes: {},
        children: [],
        mergeKey,
        childrenByKey: new Map(),
        insertionIndex,
    };
}

function getOrCreateChild(
    parent: UblElement,
    mergeKey: string,
    tag: string,
    order: number,
): UblElement {
    const existing = parent.childrenByKey.get(mergeKey);

    if (existing) {
        return existing;
    }

    const child = createElement(tag, order, mergeKey, parent.children.length);
    parent.children.push(child);
    parent.childrenByKey.set(mergeKey, child);

    return child;
}

function nonEmptyValues(value: string | readonly string[]): string[] {
    const values = Array.isArray(value) ? value : [value];

    return values.filter(
        (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
    );
}

function collectOccurrences(
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    visibility: Readonly<Record<string, VisibilityPredicate>> | undefined,
    context: VisibilityContext | undefined,
    hiddenNodeIds: ReadonlySet<string>,
): FieldOccurrence[] {
    const occurrences: FieldOccurrence[] = [];

    for (const [key, value] of Object.entries(answers.values)) {
        const { nodeId: fieldId, instancePath } = parseAnswerKey(
            key as `${string}#${string}`,
        );
        const field = model.fields[fieldId];

        // Attribute fields are emitted on the element of the field they
        // decorate, not as standalone elements.
        if (!field || field.attributeOf) {
            continue;
        }

        // A stale answer in a section this registry hides has no wizard step
        // and no `visibleWhen` gate, so it is excluded here explicitly.
        if (hiddenNodeIds.has(fieldId)) {
            continue;
        }

        // A value left in a now-hidden node must not reach the notice: the
        // eForms `forbidden` rule is an ERROR the CVS would reject.
        const predicate = visibility?.[fieldId];
        if (
            predicate &&
            context &&
            !evaluateVisibilityPredicate(predicate, context, instancePath)
        ) {
            continue;
        }

        const values = nonEmptyValues(value);

        if (values.length > 0) {
            occurrences.push({ fieldId, field, instancePath, values });
        }
    }

    return occurrences;
}

// Every repeatable entity that has any answered descendant is a materialized
// instance; each such instance emits an auto-assigned identifier (e.g.
// ORG-0001) even when the author never typed one. This produces those synthetic
// identifier occurrences, keyed to the same instance path the id-ref dropdowns
// use so references stay consistent.
function synthesizeIdentifierOccurrences(
    occurrences: readonly FieldOccurrence[],
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
): FieldOccurrence[] {
    const instances = new Map<string, string>();

    for (const occurrence of occurrences) {
        const chain = nodeChain(occurrence.field.parentNodeId, model);
        const segments = occurrence.instancePath.split(".");
        let repeatableIndex = 0;

        for (const nodeId of chain) {
            if (!model.nodes[nodeId]?.repeatable) {
                continue;
            }

            repeatableIndex += 1;
            const prefix = segments.slice(0, repeatableIndex + 1).join(".");
            instances.set(`${nodeId}|${prefix}`, nodeId);
        }
    }

    const synthetic: FieldOccurrence[] = [];

    for (const [instanceKey, nodeId] of instances) {
        const identifierFieldId = model.nodes[nodeId]?.identifierFieldId;
        const field = identifierFieldId
            ? model.fields[identifierFieldId]
            : undefined;

        if (!identifierFieldId || !field?.idScheme) {
            continue;
        }

        const prefix = instanceKey.slice(instanceKey.indexOf("|") + 1);

        // Respect an explicitly answered identifier if one exists.
        if (answers.values[`${identifierFieldId}#${prefix}`] != null) {
            continue;
        }

        synthetic.push({
            fieldId: identifierFieldId,
            field,
            instancePath: prefix,
            values: [deriveInstanceIdentifier(field.idScheme, prefix)],
        });
    }

    return synthetic;
}

// Emits each preset field once per group instance a sibling answer
// materialized, unless the preset field itself is answered there. Untouched
// groups emit nothing, so an empty cross-border-law or performance-terms block
// never reaches the notice.
function synthesizePresetOccurrences(
    occurrences: readonly FieldOccurrence[],
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    presets: readonly EformsPresetField[],
): FieldOccurrence[] {
    const synthetic: FieldOccurrence[] = [];

    for (const preset of presets) {
        const field = model.fields[preset.fieldId];

        if (!field || field.attributeOf) {
            continue;
        }

        const siblingIds = new Set(preset.siblingFieldIds);
        const instancePaths = new Set(
            occurrences
                .filter((occurrence) => siblingIds.has(occurrence.fieldId))
                .map((occurrence) => occurrence.instancePath),
        );

        for (const instancePath of instancePaths) {
            const answered =
                answers.values[`${preset.fieldId}#${instancePath}`];

            if (answered != null && nonEmptyValues(answered).length > 0) {
                continue;
            }

            synthetic.push({
                fieldId: preset.fieldId,
                field,
                instancePath,
                values: [preset.value],
            });
        }
    }

    return synthetic;
}

// Maps an identifier scheme (the `ORG`/`TPO`/`LOT` prefix of a generated id) to
// the `schemeName` attribute value it must carry in the notice (e.g.
// `ORG` → "organization"). Built from the identifier-owning fields' preset
// schemeName so a reference can recover the value the SDK omits when a field
// can point at more than one scheme.
function buildSchemeNameByScheme(
    model: EformsSerializationModel,
): Record<string, string> {
    const map: Record<string, string> = {};

    for (const field of Object.values(model.fields)) {
        if (!field.idScheme) {
            continue;
        }

        for (const attributeId of field.attributes ?? []) {
            const attributeField = model.fields[attributeId];

            if (
                attributeField &&
                attributeNameFromXPath(attributeField.xpathRelative) ===
                    "schemeName" &&
                typeof attributeField.presetValue === "string"
            ) {
                map[field.idScheme] = attributeField.presetValue;
            }
        }
    }

    return map;
}

function resolveAttributes(
    field: EformsSerializationField,
    instancePath: string,
    value: string,
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    schemeNameByScheme: Readonly<Record<string, string>>,
    hiddenNodeIds: ReadonlySet<string>,
): Record<string, string> {
    const attributes: Record<string, string> = {};

    for (const attributeId of field.attributes ?? []) {
        const attributeField = model.fields[attributeId];

        if (!attributeField) {
            continue;
        }

        const attributeName = attributeNameFromXPath(
            attributeField.xpathRelative,
        );
        // A stale answer on an attribute field this registry hides must not
        // decorate a visible owner (mirrors collectOccurrences); its preset or
        // derived fallback below still applies, so XSD-mandatory attributes
        // like currencyID stay intact.
        const answered = hiddenNodeIds.has(attributeId)
            ? undefined
            : answers.values[`${attributeId}#${instancePath}`];
        const raw = Array.isArray(answered) ? answered[0] : answered;
        let resolved =
            raw != null && raw !== "" ? raw : attributeField.presetValue;

        // A reference that can point at more than one scheme (e.g. an
        // organisation OR a touchpoint) carries no fixed preset, so its
        // mandatory `schemeName` is recovered from the referenced id's prefix.
        if (
            (resolved == null || resolved === "") &&
            attributeName === "schemeName" &&
            field.type === "id-ref"
        ) {
            resolved = schemeNameByScheme[value.split("-")[0]];
        }

        // `currencyID` is XSD-mandatory on an amount; never emit one without it.
        if (
            (resolved == null || resolved === "") &&
            attributeName === "currencyID" &&
            field.type === "amount"
        ) {
            resolved = fallbackCurrency;
        }

        // `unitCode` is XSD-mandatory on a measure and, unlike currencyID or
        // languageID, has no derivable default — a duration of "6" is
        // meaningless without days-vs-months. The form requires the unit
        // wherever the measure is answered, so reaching here means the answer
        // was built outside that path; guessing would publish a unit the
        // author never chose, so refuse instead.
        if (
            (resolved == null || resolved === "") &&
            attributeName === "unitCode" &&
            attributeField.attributeOf
        ) {
            throw new Error(
                `Measure ${attributeField.attributeOf} is answered without a unitCode (${attributeId}).`,
            );
        }

        // Multilingual text is CVS-invalid without a `languageID`; tag an
        // untagged one with the notice's official language.
        if (
            (resolved == null || resolved === "") &&
            attributeName === "languageID" &&
            field.type === "text-multilingual"
        ) {
            resolved = noticeLanguage;
        }

        if (resolved != null && resolved !== "") {
            attributes[attributeName] = resolved;
        }
    }

    return attributes;
}

function placeOccurrence(
    root: UblElement,
    occurrence: FieldOccurrence,
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    schemeNameByScheme: Readonly<Record<string, string>>,
    companionDateFieldIds: Readonly<Record<string, readonly string[]>>,
    hiddenNodeIds: ReadonlySet<string>,
): void {
    const { field, fieldId, instancePath, values } = occurrence;
    const chain = nodeChain(field.parentNodeId, model);
    const segments = instancePath.split(".");

    let current = root;
    let repeatableIndex = 0;

    // Walk the node ancestry (skipping ND-Root, which is the document element).
    for (let i = 1; i < chain.length; i += 1) {
        const node = model.nodes[chain[i]];

        if (!node) {
            continue;
        }

        let instanceKey = "";
        if (node.repeatable) {
            repeatableIndex += 1;
            instanceKey = segments.slice(1, repeatableIndex + 1).join(".");
        }

        const steps = expandSteps(node.xpathRelative, node.xsdSequenceOrder);

        for (let s = 0; s < steps.length; s += 1) {
            const step = steps[s];
            const isTerminal = s === steps.length - 1;
            const mergeKey = isTerminal
                ? `${step.tag}::node:${chain[i]}::${instanceKey}`
                : structKey(step.tag);
            current = getOrCreateChild(current, mergeKey, step.tag, step.order);
        }
    }

    const fieldSteps = expandSteps(field.xpathRelative, field.xsdSequenceOrder);
    const leafStep: XPathStep | undefined = fieldSteps.at(-1);

    if (!leafStep) {
        return;
    }

    // A field's own intermediate containers are private to that field. Two
    // fields that share an intermediate tag (e.g. cac:ContractingPartyType for
    // both the buyer legal type BT-11 and contracting type BT-740) each get
    // their own wrapper: a genuinely shared container is modelled as a node, not
    // a field step, so merging here would put two single-cardinality leaves in
    // one wrapper (e.g. two cbc:PartyTypeCode) — XSD-invalid.
    for (let s = 0; s < fieldSteps.length - 1; s += 1) {
        const step = fieldSteps[s];
        current = getOrCreateChild(
            current,
            `${step.tag}::field:${fieldId}::${s}`,
            step.tag,
            step.order,
        );
    }

    // A scheme-owning identifier is the identity of the entity its container
    // stands for, so the container admits exactly one. Two answers can still
    // reach the same container — a draft seeded before one of these paths moved
    // keeps the old answer key beside the new one, and both resolve to the same
    // instance — and emitting both is XSD-invalid. The first placed holds the
    // element, which is the explicitly answered one: synthesized identifiers are
    // placed after every answer.
    const identityKey = field.idScheme
        ? `${leafStep.tag}::identity:${fieldId}`
        : undefined;

    for (const value of values) {
        if (identityKey && current.childrenByKey.has(identityKey)) {
            continue;
        }

        const leaf = createElement(
            leafStep.tag,
            leafStep.order,
            identityKey ?? `${leafStep.tag}::leaf`,
            current.children.length,
        );
        leaf.text = toEformsLeafText(
            field,
            value,
            answers,
            companionDateFieldIds,
            instancePath,
        );
        Object.assign(
            leaf.attributes,
            resolveAttributes(
                field,
                instancePath,
                value,
                answers,
                model,
                schemeNameByScheme,
                hiddenNodeIds,
            ),
        );
        current.children.push(leaf);

        if (identityKey) {
            current.childrenByKey.set(identityKey, leaf);
        }
    }
}

// Dates and times are stored bare in the answers and only gain their required
// timezone offset here, at the wire boundary.
function toEformsLeafText(
    field: EformsSerializationField,
    value: string,
    answers: PublicationFormAnswers,
    companionDateFieldIds: Readonly<Record<string, readonly string[]>>,
    instancePath: string,
): string {
    if (field.type === "date") {
        return toEformsDateValue(value);
    }

    if (field.type === "time") {
        // A time's offset must be the one in force on the day it refers to, not
        // on the day the notice is authored: Sofia is +02:00 in winter and
        // +03:00 in summer, so a deadline set across a DST boundary would
        // otherwise be stamped an hour off. The day comes from the time's
        // companion date field — the `date` sibling under the same parent node,
        // at the same instance path (e.g. cbc:EndDate beside cbc:EndTime).
        return toEformsTimeValue(
            value,
            findCompanionDate(
                field,
                answers,
                companionDateFieldIds,
                instancePath,
            ),
        );
    }

    // The answer is entered and stored with whatever decimal separator the
    // author's locale uses, but XSD numeric literals are period-only, so the
    // wire value must always be the canonical form regardless of input. The
    // separator is swapped directly on the text rather than round-tripped
    // through Number(), which renders a value like 0.0000001 in scientific
    // notation — not a valid xsd:decimal lexical form.
    if (field.type === "number" || field.type === "amount") {
        return parseDecimalInput(value) === null
            ? value
            : value.trim().replace(",", ".");
    }

    return value;
}

// The `date` field ids that can date a time field, keyed by the parent node the
// pair shares (e.g. cbc:EndDate beside cbc:EndTime under ND-SubmissionDeadline).
// Derived from the model's structure rather than a hardcoded pairing, so a new
// date/time pair in a later SDK release needs no change here. Ordered by
// xsdSequenceOrder position: a node with more than one date (ND-Root carries
// both IssueDate and RequestedPublicationDate) must prefer the one the XSD puts
// beside the time, not whichever the field map happens to list first.
function buildCompanionDateFieldIds(
    model: EformsSerializationModel,
): Record<string, readonly string[]> {
    const byParent: Record<
        string,
        { fieldId: string; sequenceOrder: number }[]
    > = {};

    for (const [fieldId, field] of Object.entries(model.fields)) {
        if (field.type !== "date" || field.attributeOf) {
            continue;
        }

        const siblings = byParent[field.parentNodeId] ?? [];
        siblings.push({ fieldId, sequenceOrder: leafSequenceOrder(field) });
        byParent[field.parentNodeId] = siblings;
    }

    return Object.fromEntries(
        Object.entries(byParent).map(([parentNodeId, siblings]) => [
            parentNodeId,
            siblings
                .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
                .map((sibling) => sibling.fieldId),
        ]),
    );
}

function leafSequenceOrder(field: EformsSerializationField): number {
    const steps = expandSteps(field.xpathRelative, field.xsdSequenceOrder);

    return steps.at(-1)?.order ?? Number.MAX_SAFE_INTEGER;
}

function findCompanionDate(
    timeField: EformsSerializationField,
    answers: PublicationFormAnswers,
    companionDateFieldIds: Readonly<Record<string, readonly string[]>>,
    instancePath: string,
): Date | undefined {
    for (const fieldId of companionDateFieldIds[timeField.parentNodeId] ?? []) {
        const answered = answers.values[`${fieldId}#${instancePath}`];
        const raw = Array.isArray(answered) ? answered[0] : answered;

        if (typeof raw !== "string" || raw.trim() === "") {
            continue;
        }

        const parsed = new Date(`${raw.slice(0, 10)}T00:00:00Z`);

        if (!Number.isNaN(parsed.getTime())) {
            return parsed;
        }
    }

    return undefined;
}

function sortTree(element: UblElement): void {
    element.children.sort((a, b) =>
        a.order === b.order
            ? a.insertionIndex - b.insertionIndex
            : a.order - b.order,
    );

    for (const child of element.children) {
        sortTree(child);
    }
}

// Reconstructs the eForms physical (UBL) model from the neutral answers: it
// places every answered field at its XPath location, materializes repeatable
// instances, synthesizes their identifiers, and orders siblings by
// xsdSequenceOrder. The returned element is the document root (`ND-Root`).
export function buildConceptualModel(
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    visibility?: Readonly<Record<string, VisibilityPredicate>>,
    presets: readonly EformsPresetField[] = [],
    hiddenNodeIds: ReadonlySet<string> = new Set(),
): UblElement {
    const root = createElement("", 0, "root", 0);
    const presetValues = Object.fromEntries(
        presets.map((preset) => [preset.fieldId, preset.value]),
    );
    const context = visibility
        ? createVisibilityContext(answers, presetValues)
        : undefined;
    const occurrences = collectOccurrences(
        answers,
        model,
        visibility,
        context,
        hiddenNodeIds,
    );
    const synthetic = [
        ...synthesizeIdentifierOccurrences(occurrences, answers, model),
        ...synthesizePresetOccurrences(occurrences, answers, model, presets),
    ];
    const schemeNameByScheme = buildSchemeNameByScheme(model);
    const companionDateFieldIds = buildCompanionDateFieldIds(model);

    for (const occurrence of [...occurrences, ...synthetic]) {
        placeOccurrence(
            root,
            occurrence,
            answers,
            model,
            schemeNameByScheme,
            companionDateFieldIds,
            hiddenNodeIds,
        );
    }

    sortTree(root);

    return root;
}
