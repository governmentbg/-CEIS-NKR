import "server-only";

import {
    type PublicationFormAmountCurrency,
    type PublicationFormChild,
    type PublicationFormConstraints,
    type PublicationFormFieldType,
    type PublicationFormMeasureUnit,
    type PublicationFormNode,
    type PublicationFormNomenclature,
    type PublicationFormOption,
    type PublicationFormPlaceholder,
    type PublicationFormReferenceSource,
    type PublicationFormSchema,
    type PublicationFormSection,
    publicationFormLabelKeyword,
    type VisibilityPredicate,
} from "../../../domain";
import { loadCodelistOptions } from "./sdk/load-codelist";
import {
    type EformsFieldMetadata,
    loadFieldMetadata,
} from "./sdk/load-field-metadata";
import type {
    EformsContentNode,
    EformsNoticeType,
} from "./sdk/load-notice-type";

const displayTypeToFieldType: Record<string, PublicationFormFieldType> = {
    COMBOBOX: "select",
    RADIO: "select",
    TEXTBOX: "text",
    TEXTAREA: "textarea",
    DATEPICKER: "date",
    CHECKBOX: "checkbox",
    NUMBER: "number",
    AMOUNT: "amount",
    URL: "url",
};

// Data types whose editor is decided by the field's own type rather than the
// SDK `displayType`, which is a coarse UI hint (TEXTBOX for amounts, dates and
// times alike).
const metadataTypeToFieldType: Record<string, PublicationFormFieldType> = {
    amount: "amount",
    date: "date",
    time: "time",
    // The SDK lays measures out as a TEXTBOX, but they are integers with a
    // numeric range, and each carries a companion unit selector.
    measure: "number",
    url: "url",
};

// Above this many options a plain <select> becomes unusable, so the node is
// rendered as a searchable combobox instead (e.g. CPV, NUTS, country).
const comboboxOptionThreshold = 40;

// A codelist that duplicates a shared nomenclature is referenced by name instead
// of being embedded: the node stays out of the schema payload (CPV alone is
// ~9,400 options) and the renderer can offer the nomenclature's own editor,
// such as the CPV tree picker, exactly as it does for the Bulgarian forms.
// TED accepts only level-3 NUTS codes, so that picker offers the regions above
// them for navigation alone.
const nomenclaturesByCodeListId: Partial<
    Record<string, PublicationFormNomenclature>
> = {
    cpv: { source: "cpv" },
    "nuts-lvl3": { source: "nuts", leavesOnly: true },
};

interface IdentifierScheme {
    readonly identifierNodeId: string;
    readonly captionNodeId?: string;
}

// Field metadata is resolved per notice subtype, so compiling carries the subtype
// alongside the SDK version rather than the version alone.
interface NoticeContext {
    readonly sdkVersion: string;
    readonly noticeId: string;
    readonly structuralInstanceCounts: Readonly<Record<string, number>>;
}

type SectionVisibilityResolver = () => VisibilityPredicate;

// Top-level sections shown only conditionally, keyed by SDK group id. "Change"
// is hidden on an original notice and reappears for a corrigendum, which is
// exactly when the system sets the read-only change-version id. BT-758-notice
// has no `forbidden` rule of its own and GR-Change owns no identifier field, so
// gate the section on that field's presence.
const sectionVisibilityResolvers: Record<string, SectionVisibilityResolver> = {
    "GR-Change": () => ({
        op: "present",
        field: { id: "BT-758-notice", absolute: false },
    }),
};

// Sections hidden as a whole because this registry does not use them: Group of
// Lots does not apply to single-lot concession notices, and with it goes the
// lots-distribution section (group composition needs more than one lot per TED
// rule BR-BT-01375-0101, and its max-lots fields are gated on having at least
// two lots).
const hiddenSectionIds: ReadonlySet<string> = new Set([
    "GR-LotsGroup",
    "GR-Procedure-LotDistribution",
]);

// Fields hidden per notice subtype because a TED rule forbids what the SDK
// metadata still marks mandatory. Subtypes 32, 35 and 40 reject the
// tendering-party leader flag whenever the party has a single member (rule BR-OPT-00170), and
// this registry's notices always name exactly one tenderer — the
// concessionaire — so the field can never be legally answered. Hiding it
// removes both the input and the requiredness, since a hidden node's
// constraints are never evaluated; the subtype's seed blanks the stored answer
// and serialization excludes these ids outright, so a stale value a draft
// still holds cannot reach the notice either.
const hiddenNodeIdsByNoticeId: Readonly<Record<string, ReadonlySet<string>>> = {
    "32": new Set(["OPT-170-Tenderer"]),
    "35": new Set(["OPT-170-Tenderer"]),
    "40": new Set(["OPT-170-Tenderer"]),
};

const noSubtypeHiddenNodeIds: ReadonlySet<string> = new Set();

// The subtype-forbidden ids above, for the serializer's exclusion set. Only
// these are safe to exclude wholesale: a node hidden for carrying a technical
// identifier scheme is hidden from the author yet must still be serialized.
export function listSubtypeHiddenNodeIds(
    noticeId: string,
): ReadonlySet<string> {
    return hiddenNodeIdsByNoticeId[noticeId] ?? noSubtypeHiddenNodeIds;
}

// eForms pairs every field that may be withheld with a deferred-publication
// group ("published later") holding BT-195 to BT-198. The notice type only hints
// at it — the parent field carries `unpublishGroupId` so a form may attach the
// group to that field — and the TED editor offers no such affordance, so this
// registry follows TED and drops the groups. Nothing is lost on submission: the
// justification code is mandatory only inside an unpublish node, which is never
// serialized when the group has no answers.
const deferredPublicationSectionIdPrefix = "GR-Unpublish";

function isHiddenSection(groupId: string): boolean {
    return (
        hiddenSectionIds.has(groupId) ||
        groupId.startsWith(deferredPublicationSectionIdPrefix)
    );
}

// Caps on how many instances of a repeatable section the author may add. This
// registry issues single-lot concession notices, so the Lot entity is limited
// to one instance (the "add another lot" affordance is suppressed), and an
// amendment is one change to one settled contract, so the contract modification
// is limited the same way — a second row would carry neither the app's contract
// reference nor the notice it changes, both of which subtype 40 requires.
const sectionInstanceLimits: Readonly<Record<string, number>> = {
    "GR-Lot": 1,
    "GR-ContractModification": 1,
};

function resolveSectionVisibility(
    sectionId: string,
    sdkVersion: string,
): VisibilityPredicate | undefined {
    const predicate = sectionVisibilityResolvers[sectionId]?.();

    return predicate ? expandCodelistGroups(predicate, sdkVersion) : undefined;
}

export function compileNoticeSchema(
    formKey: string,
    noticeType: EformsNoticeType,
    structuralInstanceCounts: Readonly<Record<string, number>> = {},
): PublicationFormSchema {
    const nodes: Record<string, PublicationFormNode> = {};
    const schemes = collectIdentifierSchemes(noticeType.content);
    const notice: NoticeContext = {
        sdkVersion: noticeType.sdkVersion,
        noticeId: noticeType.noticeId,
        structuralInstanceCounts,
    };

    const sections = noticeType.content
        .filter((node) => node.contentType === "group")
        .map((group) => buildSection(group, notice, schemes, nodes));

    return {
        formKey,
        providerVersion: noticeType.sdkVersion,
        sections,
        nodes,
    };
}

function collectIdentifierSchemes(
    content: readonly EformsContentNode[],
): Record<string, IdentifierScheme> {
    const schemes: Record<string, IdentifierScheme> = {};

    const walk = (node: EformsContentNode): void => {
        if (
            node.contentType === "group" &&
            node._idScheme &&
            node._identifierFieldId
        ) {
            schemes[node._idScheme] = {
                identifierNodeId: node._identifierFieldId,
                captionNodeId: node._captionFieldId,
            };
        }

        for (const child of node.content ?? []) {
            walk(child);
        }
    };

    for (const node of content) {
        walk(node);
    }

    return schemes;
}

function buildSection(
    group: EformsContentNode,
    notice: NoticeContext,
    schemes: Record<string, IdentifierScheme>,
    nodes: Record<string, PublicationFormNode>,
): PublicationFormSection {
    const visibleWhen = resolveSectionVisibility(group.id, notice.sdkVersion);
    const hidden = isHiddenSection(group.id);
    const maxInstances = sectionInstanceLimits[group.id];
    const structuralInstances = notice.structuralInstanceCounts[group.id];
    const identity =
        group._idScheme && group._identifierFieldId
            ? { nodeId: group._identifierFieldId, scheme: group._idScheme }
            : undefined;

    return {
        id: group.id,
        label: resolveLabel(group),
        repeatable: Boolean(group._repeatable),
        ...(hidden ? { hidden: true } : {}),
        ...(visibleWhen ? { visibleWhen } : {}),
        ...(maxInstances != null ? { maxInstances } : {}),
        ...(structuralInstances != null ? { structuralInstances } : {}),
        ...(identity ? { identity } : {}),
        children: (group.content ?? []).map((child) =>
            buildChild(child, notice, schemes, nodes),
        ),
    };
}

function buildChild(
    node: EformsContentNode,
    notice: NoticeContext,
    schemes: Record<string, IdentifierScheme>,
    nodes: Record<string, PublicationFormNode>,
): PublicationFormChild {
    if (node.contentType === "group") {
        return {
            kind: "section",
            section: buildSection(node, notice, schemes, nodes),
        };
    }

    if (!nodes[node.id]) {
        nodes[node.id] = buildNode(node, notice, schemes);
    }

    return { kind: "node", nodeId: node.id };
}

function buildNode(
    node: EformsContentNode,
    notice: NoticeContext,
    schemes: Record<string, IdentifierScheme>,
): PublicationFormNode {
    const { sdkVersion } = notice;
    const metadata = loadFieldMetadata(sdkVersion, notice.noticeId, node.id);
    const nomenclature = metadata?.codeListId
        ? nomenclaturesByCodeListId[metadata.codeListId]
        : undefined;
    const options =
        metadata?.codeListId && !nomenclature
            ? (loadCodelistOptions(sdkVersion, metadata.codeListId) ??
              undefined)
            : undefined;
    const referenceOptions = buildReferenceSources(
        metadata?.idSchemes,
        schemes,
    );
    // A scheme-owning identifier is emitted with every row that carries it, so
    // its own SDK gate is dropped: `foldIdentifierGates` already resolves the
    // gates on the fields it guards by taking it as always present, and keeping
    // the gate here would let serialization prune the cbc:ID out of a row whose
    // other answers still materialize it — an XSD failure, not a rule error.
    const visibleWhen =
        metadata?.visibleWhen && !metadata.idScheme
            ? foldIdentifierGates(metadata.visibleWhen, notice)
            : undefined;
    const constraints = buildConstraints(metadata, notice, visibleWhen);
    // Only scheme-owning identifiers (those with an `idScheme`, e.g. ORG/LOT) are
    // system-generated technical IDs that must never be rendered. Plain `id`
    // fields without a scheme (e.g. a previous notice reference or legal-basis
    // ID) are author-entered and must stay visible.
    const hidden =
        Boolean(node.hidden) ||
        Boolean(metadata?.idScheme) ||
        hiddenNodeIdsByNoticeId[notice.noticeId]?.has(node.id) === true ||
        visibleWhen === false;
    const fieldType: PublicationFormFieldType =
        (metadata?.type ? metadataTypeToFieldType[metadata.type] : undefined) ??
        (nomenclature
            ? "combobox"
            : resolveFieldType(node.displayType, options));
    const currency =
        fieldType === "amount"
            ? buildAmountCurrency(node.id, sdkVersion)
            : undefined;
    const unit = buildMeasureUnit(metadata?.unitFieldId, notice);
    const presetValue =
        typeof node._presetValue === "string" ? node._presetValue : undefined;
    const placeholder = resolvePlaceholder(node.id, metadata?.type);

    return {
        id: node.id,
        fieldType,
        label: resolveLabel(node),
        repeatable: Boolean(node._repeatable),
        readOnly: Boolean(node.readOnly),
        ...(hidden ? { hidden } : {}),
        ...(presetValue != null ? { presetValue } : {}),
        ...(options ? { options } : {}),
        ...(nomenclature ? { nomenclature } : {}),
        ...(referenceOptions ? { referenceOptions } : {}),
        ...(currency ? { currency } : {}),
        ...(unit ? { unit } : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(constraints ? { constraints } : {}),
    };
}

// The SDK types fax numbers as `phone` too; BT-739 is the fax business term.
function resolvePlaceholder(
    nodeId: string,
    metadataType: string | undefined,
): PublicationFormPlaceholder | undefined {
    if (metadataType === "email") {
        return "email";
    }

    if (metadataType !== "phone") {
        return undefined;
    }

    return nodeId.startsWith("BT-739-") ? "fax" : "phone";
}

// A measure's unit lives in the companion attribute field the SDK names in
// `unitFieldId` — the same key the UBL serializer reads for `unitCode`.
function buildMeasureUnit(
    unitFieldId: string | undefined,
    notice: NoticeContext,
): PublicationFormMeasureUnit | undefined {
    if (!unitFieldId) {
        return undefined;
    }

    const { sdkVersion } = notice;
    const codeListId = loadFieldMetadata(
        sdkVersion,
        notice.noticeId,
        unitFieldId,
    )?.codeListId;
    const options = codeListId
        ? loadCodelistOptions(sdkVersion, codeListId)
        : undefined;

    return options ? { nodeId: unitFieldId, options } : undefined;
}

// An amount's currency lives in a companion attribute field named
// `<amountFieldId>-Currency` (the same key the UBL serializer reads for the
// `currencyID` attribute), populated from the SDK currency codelist.
function buildAmountCurrency(
    amountFieldId: string,
    sdkVersion: string,
): PublicationFormAmountCurrency | undefined {
    const options = loadCodelistOptions(sdkVersion, "currency");

    if (!options) {
        return undefined;
    }

    return { nodeId: `${amountFieldId}-Currency`, options };
}

function buildReferenceSources(
    idSchemes: readonly string[] | undefined,
    schemes: Record<string, IdentifierScheme>,
): readonly PublicationFormReferenceSource[] | undefined {
    if (!idSchemes || idSchemes.length === 0) {
        return undefined;
    }

    const sources: PublicationFormReferenceSource[] = [];
    for (const scheme of idSchemes) {
        const identifierScheme = schemes[scheme];

        if (!identifierScheme) {
            continue;
        }

        sources.push({
            scheme,
            identifierNodeId: identifierScheme.identifierNodeId,
            labelNodeId: identifierScheme.captionNodeId,
        });
    }

    return sources.length > 0 ? sources : undefined;
}

function resolveFieldType(
    displayType: string,
    options: readonly PublicationFormOption[] | undefined,
): PublicationFormFieldType {
    const base = displayTypeToFieldType[displayType] ?? "text";

    if (
        base === "select" &&
        options &&
        options.length > comboboxOptionThreshold
    ) {
        return "combobox";
    }

    return base;
}

function buildConstraints(
    metadata: EformsFieldMetadata | null,
    notice: NoticeContext,
    foldedVisibleWhen: VisibilityPredicate | boolean | undefined,
): PublicationFormConstraints | undefined {
    if (!metadata) {
        return undefined;
    }

    const { sdkVersion } = notice;
    const { required, maxLength, min, max, pattern, requiredWhen } = metadata;
    const requirement = requiredWhen
        ? foldIdentifierGates(requiredWhen, notice)
        : undefined;

    const constraints: PublicationFormConstraints = {
        ...(required || requirement === true ? { required: true } : {}),
        ...(maxLength != null ? { maxLength } : {}),
        ...(min != null ? { min } : {}),
        ...(max != null ? { max } : {}),
        ...(pattern != null ? { pattern } : {}),
        ...(typeof foldedVisibleWhen === "object"
            ? {
                  visibleWhen: expandCodelistGroups(
                      foldedVisibleWhen,
                      sdkVersion,
                  ),
              }
            : {}),
        ...(typeof requirement === "object"
            ? { requiredWhen: expandCodelistGroups(requirement, sdkVersion) }
            : {}),
    };

    return Object.keys(constraints).length > 0 ? constraints : undefined;
}

// A scheme-owning identifier (ORG, TEN, CON, …) is a technical id this app
// assigns: it is never rendered and never answered, and only materializes while
// the notice is serialized. eForms still gates real fields on its presence — the
// TED editor satisfies those gates the moment the owning instance exists, since
// it assigns the id there and then. Reading the answers at render time would
// leave every such gate unsatisfiable, hiding the fields for good (the whole
// tender block, concession revenue terms included), so the gates are resolved
// here instead: an identifier the notice always carries is always present.
function foldIdentifierGates(
    predicate: VisibilityPredicate,
    notice: NoticeContext,
): VisibilityPredicate | boolean {
    switch (predicate.op) {
        case "present":
        case "absent": {
            const identifier = Boolean(
                loadFieldMetadata(
                    notice.sdkVersion,
                    notice.noticeId,
                    predicate.field.id,
                )?.idScheme,
            );

            return identifier ? predicate.op === "present" : predicate;
        }
        case "not": {
            const operand = foldIdentifierGates(predicate.operand, notice);

            if (typeof operand === "boolean") {
                return !operand;
            }

            return operand.op === "not"
                ? operand.operand
                : { op: "not", operand };
        }
        case "and":
        case "or": {
            const decisive = predicate.op === "or";
            const folded = predicate.operands.map((operand) =>
                foldIdentifierGates(operand, notice),
            );

            if (folded.includes(decisive)) {
                return decisive;
            }

            const remaining = folded.filter(
                (operand): operand is VisibilityPredicate =>
                    typeof operand !== "boolean",
            );
            const [only] = remaining;

            if (only === undefined) {
                return !decisive;
            }

            return remaining.length === 1
                ? only
                : { op: predicate.op, operands: remaining };
        }
        default:
            return predicate;
    }
}

// An `in`/`notIn` value that is itself a codelist id (e.g. the country subsets
// `nuts-country`/`postcode-country`) is a reference to that codelist rather than
// a literal code, so it is replaced with the codelist's member codes. The
// runtime evaluator then does a plain value comparison against real codes; a
// value that is not a codelist id (an ordinary literal like `open`) is kept.
function expandCodelistGroups(
    predicate: VisibilityPredicate,
    sdkVersion: string,
): VisibilityPredicate {
    switch (predicate.op) {
        case "and":
        case "or":
            return {
                op: predicate.op,
                operands: predicate.operands.map((operand) =>
                    expandCodelistGroups(operand, sdkVersion),
                ),
            };
        case "not":
            return {
                op: "not",
                operand: expandCodelistGroups(predicate.operand, sdkVersion),
            };
        case "in":
        case "notIn":
            return {
                op: predicate.op,
                field: predicate.field,
                values: predicate.values.flatMap((value) => {
                    const codelist = loadCodelistOptions(sdkVersion, value);

                    return codelist && codelist.length > 0
                        ? codelist.map((option) => option.value)
                        : [value];
                }),
            };
        default:
            return predicate;
    }
}

function resolveLabel(node: EformsContentNode): string {
    return publicationFormLabelKeyword(node.id);
}
