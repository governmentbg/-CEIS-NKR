import "server-only";

import type {
    EformsSerializationModel,
    EformsSerializationNode,
    EformsXsdSequenceOrder,
} from "../sdk/load-serialization-model";

// One element in the emitted UBL tree. Containers (`children`) and value leaves
// (`text`) are the same shape; `order` carries the XSD sibling position so a
// parent can sort its children deterministically.
export interface UblElement {
    readonly tag: string;
    readonly order: number;
    readonly attributes: Record<string, string>;
    readonly children: UblElement[];
    text?: string;
    // Build-time only: how a re-encountered container is matched so siblings
    // merge into one element while distinct nodes/leaves stay separate.
    readonly mergeKey: string;
    readonly childrenByKey: Map<string, UblElement>;
    readonly insertionIndex: number;
}

export interface XPathStep {
    readonly tag: string;
    readonly order: number;
}

// Splits a relative XPath into its element steps, ignoring `/` that appears
// inside a `[…]` predicate (e.g. `cac:X[cbc:Y/@z='v']/cbc:W` → two steps).
export function splitXPathSteps(xpath: string): string[] {
    const steps: string[] = [];
    let depth = 0;
    let current = "";

    for (const char of xpath) {
        if (char === "[") {
            depth += 1;
        } else if (char === "]") {
            depth -= 1;
        }

        if (char === "/" && depth === 0) {
            if (current.length > 0) {
                steps.push(current);
            }
            current = "";
            continue;
        }

        current += char;
    }

    if (current.length > 0) {
        steps.push(current);
    }

    return steps;
}

// Drops the `[…]` predicate(s) from a step, leaving the bare element name. The
// predicates only disambiguate the XPath location; the discriminating child
// values are emitted by their own fields.
export function stripPredicate(step: string): string {
    const bracketIndex = step.indexOf("[");

    return bracketIndex === -1 ? step : step.slice(0, bracketIndex);
}

// The attribute name an attribute field writes (its xpathRelative ends in
// `…/@name`), e.g. `cbc:Description/@languageID` → `languageID`.
export function attributeNameFromXPath(xpath: string): string {
    const atIndex = xpath.lastIndexOf("@");

    return atIndex === -1 ? xpath : xpath.slice(atIndex + 1);
}

function orderOf(
    sequence: EformsXsdSequenceOrder | undefined,
    stepIndex: number,
    tag: string,
): number {
    const entry = sequence?.[stepIndex];

    if (!entry) {
        return 0;
    }

    if (tag in entry) {
        return entry[tag];
    }

    const values = Object.values(entry);

    return values.length > 0 ? values[0] : 0;
}

// Expands one node or field xpathRelative into ordered element steps (predicate
// stripped, attribute steps dropped — attributes are attached to their target
// element separately).
export function expandSteps(
    xpathRelative: string,
    sequence: EformsXsdSequenceOrder | undefined,
): XPathStep[] {
    const rawSteps = splitXPathSteps(xpathRelative);
    const steps: XPathStep[] = [];

    for (let index = 0; index < rawSteps.length; index += 1) {
        const rawStep = rawSteps[index];

        if (rawStep.startsWith("@")) {
            continue;
        }

        const tag = stripPredicate(rawStep);
        steps.push({ tag, order: orderOf(sequence, index, tag) });
    }

    return steps;
}

// The chain of nodes from the document root down to (and including) the given
// node, following `parentId`. Returns ids root-first; `ND-Root` is always first.
export function nodeChain(
    parentNodeId: string,
    model: EformsSerializationModel,
): string[] {
    const chain: string[] = [];
    let nodeId: string | undefined = parentNodeId;

    while (nodeId) {
        chain.push(nodeId);
        const node: EformsSerializationNode | undefined = model.nodes[nodeId];
        nodeId = node?.parentId;
    }

    return chain.reverse();
}
