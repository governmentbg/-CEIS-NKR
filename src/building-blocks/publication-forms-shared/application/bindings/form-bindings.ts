import "server-only";

import {
    answerKey,
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    type PublicationFormBindingResolver,
    type PublicationFormBoundFieldSource,
    type PublicationFormBoundRepeatable,
    type PublicationFormBoundValues,
    type PublicationFormConstantFieldBinding,
    type PublicationFormFieldBinding,
    type PublicationFormNode,
    type PublicationFormReadOnlyRelease,
    type PublicationFormRepeatableBinding,
    type PublicationFormSchema,
    type PublicationFormSection,
    type PublicationFormSourceFieldBinding,
    parseAnswerKey,
    repeatableInstanceKey,
} from "../../domain";
import { getProviderForFormKey } from "../providers/provider-registry";

export function getFormBindings(
    formKey: string,
): readonly PublicationFormFieldBinding[] {
    const provider = getProviderForFormKey(formKey);

    return provider?.listBindings?.(formKey) ?? [];
}

export function getFormReadOnlyNodeIds(formKey: string): readonly string[] {
    const provider = getProviderForFormKey(formKey);

    return provider?.listReadOnlyNodeIds?.(formKey) ?? [];
}

export interface ActiveFormBindings {
    readonly bindings: readonly PublicationFormFieldBinding[];
    readonly readOnlyNodeIds: readonly string[];
    readonly releasedNodeIds: ReadonlySet<string>;
}

const noReleasedIds: ReadonlySet<string> = new Set();

// The bindings that exist for the form this resolver resolves. A node a
// binding of the definition locks node-wide is released when every binding on
// it is unbound or blank-tolerant: whether a blank-tolerant one locks is known
// only once it resolves, so it is locked per answer instead.
export function getActiveFormBindings(
    formKey: string,
    resolver?: PublicationFormBindingResolver,
): ActiveFormBindings {
    const definitionBindings = getFormBindings(formKey);
    const readOnlyNodeIds = getFormReadOnlyNodeIds(formKey);
    const unboundSourceIds = resolver?.unboundSourceIds;
    const blankTolerantSourceIds = resolver?.blankTolerantSourceIds;

    if (!unboundSourceIds?.size && !blankTolerantSourceIds?.size) {
        return {
            bindings: definitionBindings,
            readOnlyNodeIds,
            releasedNodeIds: noReleasedIds,
        };
    }

    const bindings = definitionBindings.filter(
        (binding) =>
            isConstantBinding(binding) ||
            !unboundSourceIds?.has(binding.sourceId),
    );
    const lockedNodeIds = new Set(
        bindings
            .filter(
                (binding) =>
                    isConstantBinding(binding) ||
                    !blankTolerantSourceIds?.has(binding.sourceId),
            )
            .map(bindingNodeId),
    );
    const releasedNodeIds = new Set(
        definitionBindings
            .filter((binding) => !lockedNodeIds.has(bindingNodeId(binding)))
            .map(bindingNodeId),
    );

    return {
        bindings,
        readOnlyNodeIds: readOnlyNodeIds.filter(
            (nodeId) => !releasedNodeIds.has(nodeId),
        ),
        releasedNodeIds,
    };
}

// What the compiled definition marks read-only but this form leaves to the
// author: every released node, and every bound repeatable section none of
// whose bindings locks it here.
export function collectReadOnlyRelease(
    formKey: string,
    active: ActiveFormBindings,
    boundValues: PublicationFormBoundValues,
    resolver?: PublicationFormBindingResolver,
): PublicationFormReadOnlyRelease {
    if (active.releasedNodeIds.size === 0) {
        return { nodeIds: noReleasedIds, sectionIds: noReleasedIds };
    }

    const lockedSectionIds = new Set(
        collectSectionLockingBindings(active.bindings, boundValues, resolver)
            .filter(isRepeatableBinding)
            .map((binding) => binding.sectionId),
    );

    return {
        nodeIds: active.releasedNodeIds,
        sectionIds: new Set(
            getFormBindings(formKey)
                .filter(isRepeatableBinding)
                .map((binding) => binding.sectionId)
                .filter((sectionId) => !lockedSectionIds.has(sectionId)),
        ),
    };
}

// The bindings whose repeatable section the overlay locks: a blank-tolerant
// one only when it resolved rows, since otherwise the rows are the author's.
export function collectSectionLockingBindings(
    bindings: readonly PublicationFormFieldBinding[],
    boundValues: PublicationFormBoundValues,
    resolver?: PublicationFormBindingResolver,
): readonly PublicationFormFieldBinding[] {
    const blankTolerantSourceIds = resolver?.blankTolerantSourceIds;
    if (!blankTolerantSourceIds?.size) {
        return bindings;
    }

    return bindings.filter(
        (binding) =>
            !isRepeatableBinding(binding) ||
            !blankTolerantSourceIds.has(binding.sourceId) ||
            boundValues.repeatables.some(
                (repeatable) =>
                    repeatable.sectionId === binding.sectionId &&
                    repeatable.parentInstancePath ===
                        binding.parentInstancePath,
            ),
    );
}

function bindingNodeId(binding: PublicationFormFieldBinding): string {
    return isRepeatableBinding(binding)
        ? binding.nodeId
        : parseAnswerKey(binding.nodeKey).nodeId;
}

// The answers a provider fixes for every form of its kind, independent of any
// seed data: the statutory constants, the notice's technical wiring, and how
// many rows of a repeatable the app owns. A save re-asserts them, so the
// editor's read-only rendering is backed by the server rather than trusted from
// whatever the client posts back — and a form whose stored rows drifted is
// restored rather than left describing the wrong entities.
//
// Instance counts are floored rather than overwritten: the app owns the leading
// rows, not the list, so an organisation the author appended survives.
export function applyAppOwnedAnswers(
    formKey: string,
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    const provider = getProviderForFormKey(formKey);
    const appOwned = provider?.buildInitialAnswers?.(formKey, {});

    if (!appOwned) {
        return answers;
    }

    const repeatableInstances = { ...answers.repeatableInstances };
    for (const [key, count] of Object.entries(appOwned.repeatableInstances)) {
        repeatableInstances[key] = Math.max(
            repeatableInstances[key] ?? 0,
            count,
        );
    }

    return {
        ...answers,
        values: { ...answers.values, ...appOwned.values },
        repeatableInstances,
    };
}

// The change answers of a corrigendum, re-derived from the reference persisted
// on the form row. The overlay that turns a form into a corrigendum is applied
// once at creation, and answer keys are checked for shape alone, so without this
// a crafted save could rewrite which publication a corrigendum corrects — a
// value that travels into the notice sent to the publisher. A null reference is
// a form that is not a corrigendum and its answers are left as they are.
export function applyCorrigendumChangeAnswers(
    formKey: string,
    correctedNoticeVersionIdentifier: string | null,
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    if (!correctedNoticeVersionIdentifier) {
        return answers;
    }

    const provider = getProviderForFormKey(formKey);
    const changeValues =
        provider?.buildCorrigendumChangeAnswers?.(formKey, {
            changedNoticeVersionIdentifier: correctedNoticeVersionIdentifier,
        }) ?? {};

    if (Object.keys(changeValues).length === 0) {
        return answers;
    }

    return { ...answers, values: { ...answers.values, ...changeValues } };
}

// The answers the editor locks in place, keyed per instance so a binding that
// fills one row of a repeatable section locks that row alone.
//
// An answer the app can fill is locked whether or not it currently carries a
// value. Both sources are re-applied behind the author's back — a binding on
// every save, a seeded answer on every concedent-profile edit — so an
// editable-looking one would silently discard what the author typed. Where the
// register holds the source of truth, a blank field means that source is blank:
// the fix is to complete the concedent's contact details, not to type past them
// into a notice the next profile sync overwrites.
export function collectReadOnlyNodeKeys(
    formKey: string,
    boundValues: PublicationFormBoundValues,
): readonly PublicationFormAnswerKey[] {
    const provider = getProviderForFormKey(formKey);

    return [
        ...new Set([
            ...(provider?.listReadOnlyNodeKeys?.(formKey) ?? []),
            ...(Object.keys(boundValues.values) as PublicationFormAnswerKey[]),
        ]),
    ];
}

// A blank-tolerant source is one the register cannot complete, so its answer
// is not attributed to the register data the author would be sent to edit.
export function collectBoundFieldSources(
    formKey: string,
    boundValues: PublicationFormBoundValues,
    resolver?: PublicationFormBindingResolver,
): Readonly<
    Partial<Record<PublicationFormAnswerKey, PublicationFormBoundFieldSource>>
> {
    const provider = getProviderForFormKey(formKey);
    const sources: Partial<
        Record<PublicationFormAnswerKey, PublicationFormBoundFieldSource>
    > = { ...collectConcedentProfileSources(formKey) };

    for (const binding of provider?.listBindings?.(formKey) ?? []) {
        if (
            isConstantBinding(binding) ||
            resolver?.blankTolerantSourceIds?.has(binding.sourceId)
        ) {
            continue;
        }

        const source = getBoundFieldSource(binding.sourceId);
        if (source === null) {
            continue;
        }

        if (!isRepeatableBinding(binding)) {
            if (Object.hasOwn(boundValues.values, binding.nodeKey)) {
                sources[binding.nodeKey] = source;
            }
            continue;
        }

        for (const key of Object.keys(
            boundValues.values,
        ) as PublicationFormAnswerKey[]) {
            const { nodeId, instancePath } = parseAnswerKey(key);
            if (
                nodeId === binding.nodeId &&
                directChildIndex(instancePath, binding.parentInstancePath) !==
                    null
            ) {
                sources[key] = source;
            }
        }
    }

    return sources;
}

function collectConcedentProfileSources(
    formKey: string,
): Readonly<
    Partial<Record<PublicationFormAnswerKey, PublicationFormBoundFieldSource>>
> {
    const provider = getProviderForFormKey(formKey);
    if (!provider?.buildConcedentOrganizationValues) {
        return {};
    }

    const markerValues = {
        name: "__concedent_name__",
        cityName: "__concedent_city__",
        nutsCode: "__concedent_nuts__",
        postCode: "__concedent_post_code__",
        streetAddress: "__concedent_street_address__",
        email: "__concedent_email__",
        websiteUrl: "__concedent_website__",
        phoneNumber: "__concedent_phone__",
        faxNumber: "__concedent_fax__",
        touchPoint: {
            serviceName: "__service_name__",
            settlementId: "__service_settlement__",
            nutsCode: "__service_nuts__",
            postCode: "__service_post_code__",
            streetAddress: "__service_street_address__",
            email: "__service_email__",
            websiteUrl: "__service_website__",
            phoneNumber: "__service_phone__",
            faxNumber: "__service_fax__",
        },
    } as const;
    const contactDetailValues = new Set<string>([
        markerValues.cityName,
        markerValues.nutsCode,
        markerValues.postCode,
        markerValues.streetAddress,
        markerValues.email,
        markerValues.websiteUrl,
        markerValues.phoneNumber,
        markerValues.faxNumber,
        ...Object.values(markerValues.touchPoint),
    ]);
    const values = provider.buildConcedentOrganizationValues(
        formKey,
        markerValues,
    );
    const sources: Partial<
        Record<PublicationFormAnswerKey, PublicationFormBoundFieldSource>
    > = {};

    for (const [key, value] of Object.entries(values) as [
        PublicationFormAnswerKey,
        string,
    ][]) {
        if (value === markerValues.name) {
            sources[key] = "concedentName";
        } else if (contactDetailValues.has(value)) {
            sources[key] = "concedentContactDetails";
        }
    }

    return sources;
}

function getBoundFieldSource(
    sourceId: string,
): PublicationFormBoundFieldSource | null {
    if (sourceId.startsWith("concedent.")) {
        return "concedentContactDetails";
    }

    if (sourceId.startsWith("openingDecision.")) {
        return "openingDecision";
    }

    if (
        (sourceId.startsWith("procedure.") ||
            sourceId.startsWith("concession.")) &&
        sourceId !== "procedure.previousNoticePublicationNumber"
    ) {
        return "basicData";
    }

    return null;
}

function isRepeatableBinding(
    binding: PublicationFormFieldBinding,
): binding is PublicationFormRepeatableBinding {
    return "sectionId" in binding;
}

function isConstantBinding(
    binding: PublicationFormFieldBinding,
): binding is PublicationFormConstantFieldBinding {
    return "constant" in binding;
}

function repeatableNodeIds(
    binding: PublicationFormRepeatableBinding,
): readonly string[] {
    return [binding.nodeId, ...Object.keys(binding.constants ?? {})];
}

function directChildIndex(
    instancePath: string,
    parentInstancePath: string,
): number | null {
    const prefix = `${parentInstancePath}.`;
    if (!instancePath.startsWith(prefix)) {
        return null;
    }

    const childSegment = instancePath.slice(prefix.length);

    return /^\d+$/.test(childSegment) ? Number(childSegment) : null;
}

export function applyReadOnlyOverlay(
    schema: PublicationFormSchema,
    bindings: readonly PublicationFormFieldBinding[],
    readOnlyNodeIds: readonly string[] = [],
): PublicationFormSchema {
    if (bindings.length === 0 && readOnlyNodeIds.length === 0) {
        return schema;
    }

    // A binding locks the answer it computes, not the node everywhere it
    // appears — that lock travels with the visual model as read-only answer
    // keys. What stays node-wide here is only what a provider declares so.
    const boundNodeIds = new Set<string>(readOnlyNodeIds);
    const boundSectionIds = new Set<string>();
    for (const binding of bindings) {
        if (isRepeatableBinding(binding)) {
            boundSectionIds.add(binding.sectionId);
        }
    }

    let changed = false;
    const nodes: Record<string, PublicationFormNode> = {};
    for (const [nodeId, node] of Object.entries(schema.nodes)) {
        if (boundNodeIds.has(nodeId) && !node.readOnly) {
            nodes[nodeId] = { ...node, readOnly: true };
            changed = true;
        } else {
            nodes[nodeId] = node;
        }
    }

    let sections = schema.sections;
    if (boundSectionIds.size > 0) {
        const lockedSections = schema.sections.map((section) =>
            lockBoundSections(section, boundSectionIds),
        );
        if (
            lockedSections.some(
                (section, index) => section !== schema.sections[index],
            )
        ) {
            sections = lockedSections;
            changed = true;
        }
    }

    return changed ? { ...schema, nodes, sections } : schema;
}

function lockBoundSections(
    section: PublicationFormSection,
    boundSectionIds: ReadonlySet<string>,
): PublicationFormSection {
    let childrenChanged = false;
    const children = section.children.map((child) => {
        if (child.kind !== "section") {
            return child;
        }

        const lockedChild = lockBoundSections(child.section, boundSectionIds);
        if (lockedChild === child.section) {
            return child;
        }

        childrenChanged = true;

        return { kind: "section" as const, section: lockedChild };
    });

    const shouldLock = boundSectionIds.has(section.id) && !section.readOnly;
    if (!childrenChanged && !shouldLock) {
        return section;
    }

    return {
        ...section,
        readOnly: shouldLock ? true : section.readOnly,
        children,
    };
}

export async function computeBoundValues(
    storedAnswers: PublicationFormAnswers,
    bindings: readonly PublicationFormFieldBinding[],
    resolver?: PublicationFormBindingResolver,
): Promise<PublicationFormBoundValues> {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};
    const repeatables: PublicationFormBoundRepeatable[] = [];
    if (bindings.length === 0) {
        return { values, repeatables };
    }

    const sourceBindings: PublicationFormSourceFieldBinding[] = [];
    const repeatableBindings: PublicationFormRepeatableBinding[] = [];
    const constantBindings: PublicationFormConstantFieldBinding[] = [];
    for (const binding of bindings) {
        if (isRepeatableBinding(binding)) {
            repeatableBindings.push(binding);
        } else if (isConstantBinding(binding)) {
            constantBindings.push(binding);
        } else {
            sourceBindings.push(binding);
        }
    }

    await bindSourcedValues(
        storedAnswers,
        sourceBindings,
        repeatableBindings,
        values,
        repeatables,
        resolver,
    );
    bindConstantValues(storedAnswers, constantBindings, values);

    return { values, repeatables };
}

function bindConstantValues(
    storedAnswers: PublicationFormAnswers,
    constantBindings: readonly PublicationFormConstantFieldBinding[],
    values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
): void {
    const context = createVisibilityContext({
        ...storedAnswers,
        values: { ...storedAnswers.values, ...values },
    });

    for (const binding of constantBindings) {
        const applies =
            binding.appliesWhen === undefined ||
            evaluateVisibilityPredicate(
                binding.appliesWhen,
                context,
                parseAnswerKey(binding.nodeKey).instancePath,
            );

        values[binding.nodeKey] = applies ? binding.constant : "";
    }
}

async function bindSourcedValues(
    storedAnswers: PublicationFormAnswers,
    sourceBindings: readonly PublicationFormSourceFieldBinding[],
    repeatableBindings: readonly PublicationFormRepeatableBinding[],
    values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
    repeatables: PublicationFormBoundRepeatable[],
    resolver: PublicationFormBindingResolver | undefined,
): Promise<void> {
    if (!resolver) {
        for (const binding of sourceBindings) {
            // Without the source, an omit-when-empty answer's provenance is
            // unknowable — it may well be the author's — so it is not claimed.
            if (binding.omitWhenEmpty) {
                continue;
            }

            values[binding.nodeKey] =
                storedAnswers.values[binding.nodeKey] ?? "";
        }
        for (const binding of repeatableBindings) {
            if (binding.omitWhenEmpty) {
                continue;
            }

            repeatables.push(
                restoreStoredRepeatable(storedAnswers, binding, values),
            );
        }

        return;
    }

    const sourceIds = [
        ...new Set(
            [...sourceBindings, ...repeatableBindings].map(
                (binding) => binding.sourceId,
            ),
        ),
    ];
    const resolved = await resolver.resolve(sourceIds);
    const blankTolerantSourceIds = resolver.blankTolerantSourceIds;
    for (const binding of sourceBindings) {
        const value = resolved[binding.sourceId] ?? "";

        if (
            (binding.omitWhenEmpty ||
                blankTolerantSourceIds?.has(binding.sourceId)) &&
            isEmptyBoundValue(value)
        ) {
            continue;
        }

        values[binding.nodeKey] = value;
    }
    for (const binding of repeatableBindings) {
        const omitWhenEmpty = binding.omitWhenEmpty === true;
        const items = toBoundItems(resolved[binding.sourceId], omitWhenEmpty);
        if (
            blankTolerantSourceIds?.has(binding.sourceId) &&
            items.every((item) => item === "")
        ) {
            continue;
        }
        items.forEach((item, index) => {
            const instancePath = `${binding.parentInstancePath}.${index}`;
            if (omitWhenEmpty && item === "") {
                return;
            }

            values[answerKey(binding.nodeId, instancePath)] = item;
            for (const [companionNodeId, companionValue] of Object.entries(
                binding.constants ?? {},
            )) {
                values[answerKey(companionNodeId, instancePath)] =
                    companionValue;
            }
        });
        if (omitWhenEmpty) {
            continue;
        }

        repeatables.push({
            sectionId: binding.sectionId,
            parentInstancePath: binding.parentInstancePath,
            nodeIds: repeatableNodeIds(binding),
            count: items.length,
        });
    }
}

function isEmptyBoundValue(value: PublicationFormAnswerValue): boolean {
    return Array.isArray(value) ? value.length === 0 : value === "";
}

function toBoundItems(
    value: PublicationFormAnswerValue | undefined,
    keepBlanks: boolean,
): readonly string[] {
    if (value == null) {
        return [];
    }

    const items = Array.isArray(value) ? value : [value];

    return keepBlanks ? items : items.filter((item) => item !== "");
}

function restoreStoredRepeatable(
    storedAnswers: PublicationFormAnswers,
    binding: PublicationFormRepeatableBinding,
    values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
): PublicationFormBoundRepeatable {
    const nodeIds = repeatableNodeIds(binding);
    const nodeIdSet = new Set(nodeIds);
    let count = 0;
    for (const key of Object.keys(
        storedAnswers.values,
    ) as PublicationFormAnswerKey[]) {
        const { nodeId, instancePath } = parseAnswerKey(key);
        if (!nodeIdSet.has(nodeId)) {
            continue;
        }

        const index = directChildIndex(
            instancePath,
            binding.parentInstancePath,
        );
        if (index === null) {
            continue;
        }

        values[key] = storedAnswers.values[key];
        if (nodeId === binding.nodeId) {
            count = Math.max(count, index + 1);
        }
    }

    return {
        sectionId: binding.sectionId,
        parentInstancePath: binding.parentInstancePath,
        nodeIds,
        count,
    };
}

export function mergeBoundValues(
    answers: PublicationFormAnswers,
    bound: PublicationFormBoundValues,
): PublicationFormAnswers {
    if (
        Object.keys(bound.values).length === 0 &&
        bound.repeatables.length === 0
    ) {
        return answers;
    }

    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};
    for (const key of Object.keys(
        answers.values,
    ) as PublicationFormAnswerKey[]) {
        if (!isBoundRepeatableRowKey(key, bound.repeatables)) {
            values[key] = answers.values[key];
        }
    }
    Object.assign(values, bound.values);

    if (bound.repeatables.length === 0) {
        return { ...answers, values };
    }

    const repeatableInstances = { ...answers.repeatableInstances };
    for (const repeatable of bound.repeatables) {
        repeatableInstances[
            repeatableInstanceKey(
                repeatable.sectionId,
                repeatable.parentInstancePath,
            )
        ] = repeatable.count;
    }

    return { ...answers, values, repeatableInstances };
}

function isBoundRepeatableRowKey(
    key: PublicationFormAnswerKey,
    repeatables: readonly PublicationFormBoundRepeatable[],
): boolean {
    const { nodeId, instancePath } = parseAnswerKey(key);

    return repeatables.some(
        (repeatable) =>
            repeatable.nodeIds.includes(nodeId) &&
            directChildIndex(instancePath, repeatable.parentInstancePath) !==
                null,
    );
}
