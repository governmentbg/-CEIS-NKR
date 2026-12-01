import { parseDecimalInput } from "../../application/format";
import { validation } from "../../domain/validation";
import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    parseAnswerKey,
    repeatableInstanceKey,
} from "./publication-form-answers";
import { clearHiddenAnswers } from "./publication-form-hidden-answers";
import { materializedInstanceCount } from "./publication-form-instances";
import { isSectionVisibleInContext } from "./publication-form-outline";
import { collectPointNumbersByNodeId } from "./publication-form-point-number";
import type { PublicationFormRule } from "./publication-form-rule";
import {
    collectPresetValues,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "./publication-form-schema";
import type {
    PublicationFormValidationIssue,
    PublicationFormValidationReport,
} from "./publication-form-validation";
import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    isOptionVisible,
    type VisibilityContext,
} from "./publication-form-visibility";

const rootInstancePath = "0";

export const publicationFormConstraintRuleId = {
    required: "constraint.required",
    minLength: "constraint.minLength",
    maxLength: "constraint.maxLength",
    min: "constraint.min",
    max: "constraint.max",
    pattern: "constraint.pattern",
    option: "constraint.option",
} as const;

// The answer the length, number and pattern checks are applied to. A multi-value
// answer contributes its first non-empty entry, so the checks read the same
// entry `isAnswered` accepted rather than an empty leading one.
function firstValue(value: PublicationFormAnswerValue): string {
    if (!Array.isArray(value)) {
        return value.trim();
    }

    return (
        value.map((entry) => entry.trim()).find((entry) => entry.length > 0) ??
        ""
    );
}

function isAnswered(value: PublicationFormAnswerValue): boolean {
    if (Array.isArray(value)) {
        return value.some((entry) => entry.trim().length > 0);
    }

    return value.trim().length > 0;
}

// A pattern authored against a wire format may not compile; an uncompilable one
// is treated as "no check" rather than failing every answer, matching the
// client-side pattern validator.
function compilePattern(pattern: string): RegExp | null {
    try {
        return new RegExp(`^(?:${pattern})$`);
    } catch {
        return null;
    }
}

function sectionInstanceCount(
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string,
): number {
    return materializedInstanceCount(
        section,
        answers.repeatableInstances[
            repeatableInstanceKey(section.id, instancePath)
        ] ?? 0,
    );
}

function isNodeRequiredInContext(
    node: PublicationFormNode,
    context: VisibilityContext,
    instancePath: string,
): boolean {
    if (node.constraints?.required) {
        return true;
    }

    const predicate = node.constraints?.requiredWhen;

    return predicate
        ? evaluateVisibilityPredicate(predicate, context, instancePath)
        : false;
}

function isNodeVisibleInContext(
    node: PublicationFormNode,
    context: VisibilityContext,
    instancePath: string,
): boolean {
    const predicate = node.constraints?.visibleWhen;

    return predicate
        ? evaluateVisibilityPredicate(predicate, context, instancePath)
        : true;
}

function collectNodeIssues(
    node: PublicationFormNode,
    answers: PublicationFormAnswers,
    context: VisibilityContext,
    instancePath: string,
    issues: PublicationFormValidationIssue[],
): void {
    // A system-managed field has no input to fix, so an issue on it would be
    // unactionable.
    if (node.hidden === true) {
        return;
    }

    if (!isNodeVisibleInContext(node, context, instancePath)) {
        return;
    }

    const key = answerKey(node.id, instancePath);
    const value = answers.values[key];
    const constraints = node.constraints;

    if (value === undefined || !isAnswered(value)) {
        if (isNodeRequiredInContext(node, context, instancePath)) {
            issues.push({
                severity: "error",
                nodeKey: key,
                nodeLabelKey: node.label,
                ruleId: publicationFormConstraintRuleId.required,
                rawMessage: `"${node.id}" is required.`,
                messageKey: validation.keywords.required,
            });
        }

        return;
    }

    if (answersHiddenOption(node, value, context, instancePath)) {
        issues.push({
            severity: "error",
            nodeKey: key,
            nodeLabelKey: node.label,
            ruleId: publicationFormConstraintRuleId.option,
            rawMessage: `"${node.id}" holds a value whose option is not offered.`,
            messageKey: validation.keywords.invalid,
        });
    }

    if (!constraints) {
        return;
    }

    const text = firstValue(value);

    if (
        constraints.minLength !== undefined &&
        text.length < constraints.minLength
    ) {
        issues.push({
            severity: "error",
            nodeKey: key,
            nodeLabelKey: node.label,
            ruleId: publicationFormConstraintRuleId.minLength,
            rawMessage: `"${node.id}" is shorter than ${constraints.minLength}.`,
            messageKey: `${validation.keywords.minLength}|min:${constraints.minLength}`,
        });
    }

    if (
        constraints.maxLength !== undefined &&
        text.length > constraints.maxLength
    ) {
        issues.push({
            severity: "error",
            nodeKey: key,
            nodeLabelKey: node.label,
            ruleId: publicationFormConstraintRuleId.maxLength,
            rawMessage: `"${node.id}" is longer than ${constraints.maxLength}.`,
            messageKey: `${validation.keywords.maxLength}|max:${constraints.maxLength}`,
        });
    }

    if (constraints.min !== undefined || constraints.max !== undefined) {
        const numeric = parseDecimalInput(text);

        if (numeric === null) {
            issues.push({
                severity: "error",
                nodeKey: key,
                nodeLabelKey: node.label,
                ruleId: publicationFormConstraintRuleId.min,
                rawMessage: `"${node.id}" is not a number.`,
                messageKey: validation.keywords.invalidNumber,
            });
        } else {
            if (constraints.min !== undefined && numeric < constraints.min) {
                issues.push({
                    severity: "error",
                    nodeKey: key,
                    nodeLabelKey: node.label,
                    ruleId: publicationFormConstraintRuleId.min,
                    rawMessage: `"${node.id}" is below ${constraints.min}.`,
                    messageKey: validation.keywords.minNumber,
                });
            }

            if (constraints.max !== undefined && numeric > constraints.max) {
                issues.push({
                    severity: "error",
                    nodeKey: key,
                    nodeLabelKey: node.label,
                    ruleId: publicationFormConstraintRuleId.max,
                    rawMessage: `"${node.id}" is above ${constraints.max}.`,
                    messageKey: validation.keywords.maxNumber,
                });
            }
        }
    }

    if (constraints.pattern !== undefined) {
        const compiled = compilePattern(constraints.pattern);

        if (compiled && !compiled.test(text)) {
            issues.push({
                severity: "error",
                nodeKey: key,
                nodeLabelKey: node.label,
                ruleId: publicationFormConstraintRuleId.pattern,
                rawMessage: `"${node.id}" does not match its pattern.`,
                messageKey:
                    node.fieldType === "url"
                        ? validation.keywords.invalidUrl
                        : validation.keywords.invalid,
            });
        }
    }
}

// An option the renderer does not offer must not be answerable by posting its
// value directly, so the same predicate gates it here.
function answersHiddenOption(
    node: PublicationFormNode,
    value: PublicationFormAnswerValue,
    context: VisibilityContext,
    instancePath: string,
): boolean {
    const answered = new Set(
        (Array.isArray(value) ? value : [value]).map((entry) => entry.trim()),
    );

    return (node.options ?? []).some(
        (option) =>
            answered.has(option.value) &&
            !isOptionVisible(option, context, instancePath),
    );
}

function collectSectionIssues(
    schema: PublicationFormSchema,
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    context: VisibilityContext,
    instancePath: string,
    issues: PublicationFormValidationIssue[],
): void {
    if (!isSectionVisibleInContext(section, context, instancePath)) {
        return;
    }

    const childPaths = section.repeatable
        ? Array.from(
              {
                  length: sectionInstanceCount(section, answers, instancePath),
              },
              (_, index) => `${instancePath}.${index}`,
          )
        : [instancePath];

    for (const childPath of childPaths) {
        for (const child of section.children) {
            if (child.kind === "node") {
                const node = schema.nodes[child.nodeId];

                if (node) {
                    collectNodeIssues(
                        node,
                        answers,
                        context,
                        childPath,
                        issues,
                    );
                }
            } else {
                collectSectionIssues(
                    schema,
                    child.section,
                    answers,
                    context,
                    childPath,
                    issues,
                );
            }
        }
    }
}

// Collects the instance paths a scoped rule is evaluated at: one per
// materialized row of the scope section, honouring visibility, so a rule inside
// a repeatable group is checked once per row.
function collectScopeInstancePaths(
    schema: PublicationFormSchema,
    scopeSectionId: string,
    answers: PublicationFormAnswers,
    context: VisibilityContext,
): readonly string[] {
    const paths: string[] = [];

    const walk = (
        section: PublicationFormSection,
        instancePath: string,
    ): void => {
        if (!isSectionVisibleInContext(section, context, instancePath)) {
            return;
        }

        const childPaths = section.repeatable
            ? Array.from(
                  {
                      length: sectionInstanceCount(
                          section,
                          answers,
                          instancePath,
                      ),
                  },
                  (_, index) => `${instancePath}.${index}`,
              )
            : [instancePath];

        if (section.id === scopeSectionId) {
            paths.push(...childPaths);

            return;
        }

        for (const childPath of childPaths) {
            for (const child of section.children) {
                if (child.kind === "section") {
                    walk(child.section, childPath);
                }
            }
        }
    };

    for (const section of schema.sections) {
        walk(section, rootInstancePath);
    }

    return paths;
}

function collectRuleIssues(
    schema: PublicationFormSchema,
    rule: PublicationFormRule,
    answers: PublicationFormAnswers,
    context: VisibilityContext,
    issues: PublicationFormValidationIssue[],
): void {
    const instancePaths = rule.scopeSectionId
        ? collectScopeInstancePaths(
              schema,
              rule.scopeSectionId,
              answers,
              context,
          )
        : [rootInstancePath];

    for (const instancePath of instancePaths) {
        if (evaluateVisibilityPredicate(rule.mustHold, context, instancePath)) {
            continue;
        }

        // No `nodeLabelKey`: a rule's own message names its subject, unlike the
        // generic constraint messages, so a reader that prefixes the field label
        // would repeat it.
        issues.push({
            severity: rule.severity ?? "error",
            ...(rule.anchorNodeId
                ? { nodeKey: answerKey(rule.anchorNodeId, instancePath) }
                : {}),
            ruleId: rule.ruleId,
            rawMessage: `Rule "${rule.ruleId}" is not satisfied.`,
            messageKey: rule.messageKey,
        });
    }
}

// Stamps every issue that names a field with the specification point that field
// is filed under. Applied once over the collected issues rather than at each
// push site: the point follows from the node key alone, and a form-level rule
// anchored to no field correctly gets none.
function withPointNumbers(
    schema: PublicationFormSchema,
    issues: readonly PublicationFormValidationIssue[],
): readonly PublicationFormValidationIssue[] {
    const pointNumbers = collectPointNumbersByNodeId(schema);

    if (pointNumbers.size === 0) {
        return issues;
    }

    return issues.map((issue) => {
        if (issue.nodeKey === undefined) {
            return issue;
        }

        const pointNumber = pointNumbers.get(
            parseAnswerKey(issue.nodeKey).nodeId,
        );

        return pointNumber === undefined ? issue : { ...issue, pointNumber };
    });
}

// Walks the schema honouring visibility — a hidden field's requiredness does
// not apply — then evaluates the form-level rules. Pure and dependency-free so
// the identical function runs on the server (authoritative) and in the browser
// (live re-run after a failed validate); `checkedAt` is the only impure input
// and is injectable for that reason.
export function evaluatePublicationFormRules(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    checkedAt: string = new Date().toISOString(),
): PublicationFormValidationReport {
    const visibleAnswers = clearHiddenAnswers(schema, answers, checkedAt);
    const context = createVisibilityContext(
        visibleAnswers,
        collectPresetValues(schema),
        checkedAt,
    );
    const issues: PublicationFormValidationIssue[] = [];

    for (const section of schema.sections) {
        collectSectionIssues(
            schema,
            section,
            visibleAnswers,
            context,
            rootInstancePath,
            issues,
        );
    }

    for (const rule of schema.rules ?? []) {
        collectRuleIssues(schema, rule, visibleAnswers, context, issues);
    }

    const reported = withPointNumbers(schema, issues);

    return {
        passed: !reported.some((issue) => issue.severity === "error"),
        issues: reported,
        checkedAt,
    };
}
