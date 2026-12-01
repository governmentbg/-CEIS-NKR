import {
    answerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    parseAnswerKey,
} from "./publication-form-answers";
import type {
    PublicationFormInstanceIdentity,
    PublicationFormSchema,
    PublicationFormSection,
} from "./publication-form-schema";

const identifierDigits = 4;

const rootInstancePath = "0";

function firstText(value: PublicationFormAnswerValue | undefined): string {
    if (value === undefined) {
        return "";
    }

    return (Array.isArray(value) ? (value[0] ?? "") : value).trim();
}

function formatIdentifier(scheme: string, sequence: number): string {
    return `${scheme}-${String(sequence).padStart(identifierDigits, "0")}`;
}

// The sequence a row answers to while it carries no stored identifier: the one
// `deriveInstanceIdentifier` reads off its position. Every form created before
// identifiers were stored is in that state, so these sequences are in use and
// must not be handed to a new row.
function derivedSequence(rowPath: string): number {
    const index = Number.parseInt(
        rowPath.slice(rowPath.lastIndexOf(".") + 1),
        10,
    );

    return Number.isNaN(index) ? 1 : index + 1;
}

function storedSequence(scheme: string, identifier: string): number | null {
    const prefix = `${scheme}-`;

    if (!identifier.startsWith(prefix)) {
        return null;
    }

    const sequence = Number.parseInt(identifier.slice(prefix.length), 10);

    return Number.isNaN(sequence) ? null : sequence;
}

function appendDescendantNodeIds(
    section: PublicationFormSection,
    nodeIds: Set<string>,
): void {
    for (const child of section.children) {
        if (child.kind === "node") {
            nodeIds.add(child.nodeId);
        } else {
            appendDescendantNodeIds(child.section, nodeIds);
        }
    }
}

interface IdentityScope {
    // Every node a row of this identity can answer, so an existing row can be
    // recognised from any one of its answers rather than from its identifier
    // alone — a row that predates stored identifiers has no identifier answer.
    readonly nodeIds: ReadonlySet<string>;
    // How many instance-path segments a row of this identity has. Fixed by where
    // the section sits, so it turns any descendant answer's path into its row.
    readonly rowSegmentCount: number;
}

// Where the given identity's rows live in this schema. The same section is
// declared once and instantiated under each parent row, so one scope covers
// every organisation's touch points rather than one per organisation.
function collectIdentityScopes(
    schema: PublicationFormSchema,
    identity: PublicationFormInstanceIdentity,
): IdentityScope[] {
    const scopes: IdentityScope[] = [];

    const walk = (section: PublicationFormSection, depth: number): void => {
        const rowSegmentCount = section.repeatable ? depth + 1 : depth;

        if (section.identity?.nodeId === identity.nodeId) {
            const nodeIds = new Set<string>();
            appendDescendantNodeIds(section, nodeIds);
            scopes.push({ nodeIds, rowSegmentCount });
        }

        for (const child of section.children) {
            if (child.kind === "section") {
                walk(child.section, rowSegmentCount);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section, rootInstancePath.split(".").length);
    }

    return scopes;
}

// Every sequence this identity has already committed to, whether written on a
// row or merely implied by a row's position. Skipping the implied ones would
// hand a new row a sequence an untouched row still answers to, leaving two rows
// with one identity — which is a rejected notice, or a reference resolving to
// the wrong entity.
function usedSequences(
    schema: PublicationFormSchema,
    identity: PublicationFormInstanceIdentity,
    answers: PublicationFormAnswers,
): Set<number> {
    const scopes = collectIdentityScopes(schema, identity);
    const used = new Set<number>();

    for (const key of Object.keys(
        answers.values,
    ) as PublicationFormAnswerKey[]) {
        const { nodeId, instancePath } = parseAnswerKey(key);

        if (nodeId === identity.nodeId) {
            const stored = storedSequence(
                identity.scheme,
                firstText(answers.values[key]),
            );

            if (stored !== null) {
                used.add(stored);
                continue;
            }
        }

        for (const scope of scopes) {
            if (!scope.nodeIds.has(nodeId)) {
                continue;
            }

            const segments = instancePath.split(".");

            if (segments.length < scope.rowSegmentCount) {
                continue;
            }

            used.add(
                derivedSequence(
                    segments.slice(0, scope.rowSegmentCount).join("."),
                ),
            );
        }
    }

    return used;
}

function collectIdentities(
    schema: PublicationFormSchema,
): PublicationFormInstanceIdentity[] {
    const identities = new Map<string, PublicationFormInstanceIdentity>();

    const walk = (section: PublicationFormSection): void => {
        if (section.identity) {
            identities.set(section.identity.nodeId, section.identity);
        }

        for (const child of section.children) {
            if (child.kind === "section") {
                walk(child.section);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section);
    }

    return [...identities.values()];
}

// The identifiers the form answered to before the change and no longer does.
function releasedIdentifiers(
    schema: PublicationFormSchema,
    previousAnswers: PublicationFormAnswers,
    answers: PublicationFormAnswers,
): Set<string> {
    const released = new Set<string>();

    for (const identity of collectIdentities(schema)) {
        const remaining = usedSequences(schema, identity, answers);

        for (const sequence of usedSequences(
            schema,
            identity,
            previousAnswers,
        )) {
            if (!remaining.has(sequence)) {
                released.add(formatIdentifier(identity.scheme, sequence));
            }
        }
    }

    return released;
}

// The counterpart to allocation. A reference answer names a row by its technical
// identifier, so removing that row leaves the reference naming an entity the
// notice no longer carries — and the sequence is free again, so a row added
// later can be issued it and inherit the reference. Cleared here, a reference
// names the row the author picked or nothing at all.
export function clearReferencesToRemovedInstances(
    schema: PublicationFormSchema,
    previousAnswers: PublicationFormAnswers,
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    const released = releasedIdentifiers(schema, previousAnswers, answers);

    if (released.size === 0) {
        return answers;
    }

    const values = { ...answers.values };
    let cleared = false;

    for (const key of Object.keys(values) as PublicationFormAnswerKey[]) {
        const { nodeId } = parseAnswerKey(key);

        if (!schema.nodes[nodeId]?.referenceOptions) {
            continue;
        }

        const value = values[key];

        if (Array.isArray(value)) {
            const kept = value.filter((entry) => !released.has(entry.trim()));

            if (kept.length === value.length) {
                continue;
            }

            cleared = true;

            if (kept.length === 0) {
                delete values[key];
            } else {
                values[key] = kept;
            }

            continue;
        }

        if (released.has(value.trim())) {
            delete values[key];
            cleared = true;
        }
    }

    return cleared ? { ...answers, values } : answers;
}

function rowExists(
    scope: IdentityScope,
    rowPath: string,
    answers: PublicationFormAnswers,
): boolean {
    for (const key of Object.keys(
        answers.values,
    ) as PublicationFormAnswerKey[]) {
        const { nodeId, instancePath } = parseAnswerKey(key);

        if (
            scope.nodeIds.has(nodeId) &&
            (instancePath === rowPath || instancePath.startsWith(`${rowPath}.`))
        ) {
            return true;
        }
    }

    return false;
}

// Gives the rows of a repeatable that just grew their technical identifier, so
// the identifier belongs to the row rather than to the slot it sits in.
//
// eForms identifies a repeatable entity by a technical id — ORG-0001, LOT-0001 —
// that sibling answers reference. Derived from the row's position, the id was a
// property of the position: removing a row renumbered every row after it, so
// every stored reference silently came to name a different entity. Stored with
// the row, the id travels with it when the rows after a removed one shift down.
//
// A row that predates stored identifiers keeps the one its position implies,
// rather than being renamed out from under the references that already point at
// it. A genuinely new row takes the first sequence no row has ever answered to:
// reusing a freed one would inherit every reference still naming the row it
// belonged to.
export function allocateInstanceIdentifiers(
    schema: PublicationFormSchema,
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    parentInstancePath: string,
    rowCount: number,
): PublicationFormAnswers {
    const { identity } = section;

    if (!identity) {
        return answers;
    }

    const nodeIds = new Set<string>();
    appendDescendantNodeIds(section, nodeIds);
    const scope: IdentityScope = {
        nodeIds,
        rowSegmentCount: parentInstancePath.split(".").length + 1,
    };
    const used = usedSequences(schema, identity, answers);
    let highest = Math.max(0, ...used);
    const allocated: Record<
        PublicationFormAnswerKey,
        PublicationFormAnswerValue
    > = {};

    for (let index = 0; index < rowCount; index += 1) {
        const rowPath = `${parentInstancePath}.${index}`;
        const key = answerKey(identity.nodeId, rowPath);

        if (firstText(answers.values[key])) {
            continue;
        }

        // A row that is already there keeps the sequence it answered to; only a
        // row appearing now takes a new one, and it takes one past every sequence
        // ever issued rather than the lowest currently free — a gap is a sequence
        // some removed row had, and references to it may still exist.
        if (rowExists(scope, rowPath, answers)) {
            allocated[key] = formatIdentifier(
                identity.scheme,
                derivedSequence(rowPath),
            );
            continue;
        }

        highest += 1;
        allocated[key] = formatIdentifier(identity.scheme, highest);
    }

    if (Object.keys(allocated).length === 0) {
        return answers;
    }

    return { ...answers, values: { ...answers.values, ...allocated } };
}
