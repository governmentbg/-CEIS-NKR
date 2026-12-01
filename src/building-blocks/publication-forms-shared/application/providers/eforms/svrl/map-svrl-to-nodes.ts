import "server-only";

import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
} from "../../../../domain/publication-form-answers";
import type {
    PublicationFormValidationIssue,
    PublicationFormValidationSeverity,
} from "../../../../domain/publication-form-validation";
import type { EformsSerializationModel } from "../sdk/load-serialization-model";
import {
    expandSteps,
    nodeChain,
    splitXPathSteps,
    stripPredicate,
} from "../serialization/xpath-tree";
import type { SvrlAssertion } from "./parse-svrl";

interface FieldLocalPath {
    readonly fieldId: string;
    readonly localNames: readonly string[];
}

// Maps each failed Schematron assertion to a neutral validation issue, resolving
// its `location` XPath back to the answer key that produced that element so the
// error can render inline. The inverse mapping matches on the trailing (leaf-most)
// element names shared between the assertion location and each field's serialized
// path: those are stable even though the SVRL location's leading root/extension
// wrapper and its positional predicates are not (risk 3 in the plan). When a
// location cannot be resolved to exactly one field, the issue is kept without a
// node key and surfaces at report level rather than being dropped.
export function mapSvrlAssertionsToIssues(
    assertions: readonly SvrlAssertion[],
    model: EformsSerializationModel,
    answers: PublicationFormAnswers,
): PublicationFormValidationIssue[] {
    const fieldLocalPaths = buildFieldLocalPaths(model);

    return assertions.map((assertion) => ({
        severity: toSeverity(assertion.role),
        nodeKey: resolveNodeKey(assertion, fieldLocalPaths, answers),
        ruleId: assertion.ruleId ?? assertion.test ?? "cvs",
        rawMessage: assertion.message,
    }));
}

function buildFieldLocalPaths(
    model: EformsSerializationModel,
): FieldLocalPath[] {
    const paths: FieldLocalPath[] = [];

    for (const [fieldId, field] of Object.entries(model.fields)) {
        // Attribute fields decorate another field's element; they never own an
        // element location an assertion could point at.
        if (field.attributeOf) {
            continue;
        }

        const localNames: string[] = [];

        for (const nodeId of nodeChain(field.parentNodeId, model)) {
            const node = model.nodes[nodeId];

            if (!node) {
                continue;
            }

            appendLocalNames(
                localNames,
                expandSteps(node.xpathRelative, node.xsdSequenceOrder),
            );
        }

        appendLocalNames(
            localNames,
            expandSteps(field.xpathRelative, field.xsdSequenceOrder),
        );

        if (localNames.length > 0) {
            paths.push({ fieldId, localNames });
        }
    }

    return paths;
}

function appendLocalNames(
    target: string[],
    steps: readonly { tag: string }[],
): void {
    for (const step of steps) {
        const name = localName(step.tag);

        // `ND-Root` expands to the wildcard `*`; it carries no discriminating
        // name, so it is left out of the comparison path.
        if (name && name !== "*") {
            target.push(name);
        }
    }
}

function resolveNodeKey(
    assertion: SvrlAssertion,
    fieldLocalPaths: readonly FieldLocalPath[],
    answers: PublicationFormAnswers,
): PublicationFormAnswerKey | undefined {
    if (!assertion.location) {
        return undefined;
    }

    const locationNames = locationLocalNames(assertion.location);

    if (locationNames.length === 0) {
        return undefined;
    }

    let bestScore = 0;
    let bestFieldId: string | undefined;
    let bestCount = 0;

    for (const { fieldId, localNames } of fieldLocalPaths) {
        const suffix = commonSuffixLength(localNames, locationNames);

        if (suffix === 0) {
            continue;
        }

        const exact =
            suffix === localNames.length && suffix === locationNames.length;
        const score = suffix * 2 + (exact ? 1 : 0);

        if (score > bestScore) {
            bestScore = score;
            bestFieldId = fieldId;
            bestCount = 1;
        } else if (score === bestScore) {
            bestCount += 1;
        }
    }

    // No candidate, or an ambiguous tie between distinct fields: keep the issue
    // at report level instead of guessing.
    if (!bestFieldId || bestCount > 1) {
        return undefined;
    }

    return `${bestFieldId}#${resolveInstancePath(bestFieldId, answers)}`;
}

// CVS locations carry positional predicates for repeatable instances, but mapping
// those indices back to our instance paths is unreliable, so the issue attaches to
// an answered instance (the root instance when present) and falls back to the root
// path — which is also where a "missing mandatory field" error belongs.
function resolveInstancePath(
    fieldId: string,
    answers: PublicationFormAnswers,
): string {
    const prefix = `${fieldId}#`;
    let firstAnswered: string | undefined;

    for (const key of Object.keys(answers.values)) {
        if (!key.startsWith(prefix)) {
            continue;
        }

        const instancePath = key.slice(prefix.length);

        if (instancePath === "0") {
            return "0";
        }

        if (firstAnswered === undefined || instancePath < firstAnswered) {
            firstAnswered = instancePath;
        }
    }

    return firstAnswered ?? "0";
}

function locationLocalNames(location: string): string[] {
    const names: string[] = [];

    for (const rawStep of splitXPathSteps(location)) {
        const name = stepLocalName(rawStep);

        if (name) {
            names.push(name);
        }
    }

    // The SVRL location is absolute, so its first step is always the document
    // root element (e.g. ContractNotice). Field paths start below the root
    // (ND-Root serializes as a wildcard and is dropped), so the root step is
    // removed here to keep both sides aligned for suffix comparison.
    return names.slice(1);
}

function stepLocalName(rawStep: string): string | null {
    // `*[local-name()='Name']` form: the element name lives in the predicate.
    const localNameMatch = rawStep.match(
        /local-name\(\)\s*=\s*['"]([^'"]+)['"]/,
    );

    if (localNameMatch) {
        return localNameMatch[1];
    }

    const bare = stripPredicate(rawStep);

    if (
        bare === "" ||
        bare === "*" ||
        bare.startsWith("@") ||
        bare.includes("(")
    ) {
        return null;
    }

    return localName(bare);
}

function localName(tag: string): string {
    const colonIndex = tag.indexOf(":");

    return colonIndex === -1 ? tag : tag.slice(colonIndex + 1);
}

function commonSuffixLength(
    left: readonly string[],
    right: readonly string[],
): number {
    let leftIndex = left.length - 1;
    let rightIndex = right.length - 1;
    let length = 0;

    while (
        leftIndex >= 0 &&
        rightIndex >= 0 &&
        left[leftIndex] === right[rightIndex]
    ) {
        leftIndex -= 1;
        rightIndex -= 1;
        length += 1;
    }

    return length;
}

function toSeverity(
    role: string | undefined,
): PublicationFormValidationSeverity {
    const normalized = role?.toLowerCase() ?? "";

    if (normalized.includes("warn") || normalized === "info") {
        return "warning";
    }

    return "error";
}
