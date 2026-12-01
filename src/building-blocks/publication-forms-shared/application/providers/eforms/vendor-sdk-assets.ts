// Maintenance tool (run via `pnpm sdk:vendor`), NOT application code.
//
// Vendors the subset of the eForms SDK that this registry's publication forms
// need, distilled to small static JSON so the app imports plain data (no
// runtime XML parser, no network at build/run time). It also regenerates the
// version-keyed loader maps under `sdk/generated/` so upgrading to a new SDK
// tag is a single command and never requires hand-editing the loaders.
//
// Field metadata is distilled **per notice subtype** (`field-metadata/<id>.json`)
// because eForms resolves a field's codelist, mandatory flag and forbidden
// condition per subtype: `BT-01-notice` takes `legal-basis-19` on subtype 19 and
// `legal-basis-32` on subtype 32. One map per version would make the two
// subtypes overwrite each other on the fields they share.
// Field/group labels are vendored as translations (`labels.json`, from the SDK
// translation files) and turned into `str_publication_form_<id>` keywords: the
// script regenerates the keyword registry in the localization building block
// and seeds `public/languages/*.json` add-only — an existing catalogue value is
// never overwritten, so manual translation edits survive re-vendoring.
//
// Usage:
//   pnpm sdk:vendor                 # regenerate loader maps + keywords/catalogues from assets already on disk
//   pnpm sdk:vendor 1.15.0 19       # fetch + distill SDK tag 1.15.0 notice 19, then regenerate
//
// A fetch run re-distills every notice type already vendored under that tag, not
// only the one named, so the shared per-version assets (serialization model,
// labels, codelists) are the union over all of them rather than the last one
// fetched — adding a subtype cannot drop the fields an existing one needs.
//
// After running, review the git diff, run `pnpm test`, and add the new version
// to any version constants (e.g. `getCurrentEformsSdkVersion`).

import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compareOrdinal } from "../../../../domain/compare-ordinal";
import {
    publicationFormLabelKeyword,
    publicationFormLabelKeywordPrefix,
} from "../../../domain/publication-form-label-keyword";
import {
    collectPredicateFieldIds,
    type VisibilityPredicate,
} from "../../../domain/publication-form-visibility";
import { negatePredicate, parseEfxCondition } from "./sdk/efx-condition-parser";
import { planCatalogueMerge } from "./vendor-catalogue-merge";
import {
    buildLabelTranslations,
    decodeEntities,
    type LabelContentNode,
    type LabelTranslation,
    parseLabelNameEntries,
} from "./vendor-label-translations";

const eformsDir = dirname(fileURLToPath(import.meta.url));
const assetsDir = join(eformsDir, "assets");
const generatedDir = join(eformsDir, "sdk", "generated");

const [tagArg, noticeArg] = process.argv.slice(2);
const noticeIdToFetch = noticeArg ?? "19";

// Codelists with more rows than this (e.g. CPV, ~9.4k codes) are written as
// compact JSON to keep the repo/diffs manageable; smaller lists stay
// pretty-printed for readability.
const compactCodelistThreshold = 2000;

type XsdSequenceOrder = readonly Record<string, number>[];

interface EformsField {
    readonly id: string;
    readonly type: string;
    readonly parentNodeId?: string;
    readonly xpathRelative?: string;
    readonly xsdSequenceOrder?: XsdSequenceOrder;
    readonly maxLength?: number;
    readonly idScheme?: string;
    readonly idSchemes?: readonly string[];
    readonly attributeOf?: string;
    readonly attributeName?: string;
    readonly attributes?: readonly string[];
    readonly presetValue?: string;
    readonly codeList?: {
        readonly value?: { readonly id?: string };
        readonly constraints?: readonly {
            readonly noticeTypes?: readonly string[];
            readonly value?: { readonly id?: string };
        }[];
    };
    readonly mandatory?: {
        readonly value?: boolean;
        readonly constraints?: readonly {
            readonly noticeTypes?: readonly string[];
            readonly value?: boolean;
            readonly condition?: string;
        }[];
    };
    readonly forbidden?: {
        readonly value?: boolean;
        readonly constraints?: readonly {
            readonly noticeTypes?: readonly string[];
            readonly value?: boolean;
            readonly condition?: string;
        }[];
    };
    readonly pattern?: {
        readonly value?: string;
    };
    readonly numericRange?: {
        readonly value?: {
            readonly minNumber?: number;
            readonly maxNumber?: number;
        };
    };
}

interface EformsNode {
    readonly id: string;
    readonly parentId?: string;
    readonly xpathRelative?: string;
    readonly xsdSequenceOrder?: XsdSequenceOrder;
    readonly repeatable?: boolean;
    readonly identifierFieldId?: string;
}

interface DistilledField {
    type: string;
    codeListId?: string;
    maxLength?: number;
    required?: boolean;
    idScheme?: string;
    idSchemes?: readonly string[];
    visibleWhen?: VisibilityPredicate;
    requiredWhen?: VisibilityPredicate;
    pattern?: string;
    min?: number;
    max?: number;
    /** Id of the measure field this one supplies the `unitCode` for. */
    unitOf?: string;
    /** Id of the unit field that supplies this measure's `unitCode`. */
    unitFieldId?: string;
}

// The subset of fields.json the UBL serializer needs: the XML node tree plus
// each field's placement (parent node, relative XPath, sibling order, typed
// attributes). Kept separate from field-metadata.json (which drives the UI
// schema) so the two concerns stay independent.
interface SerializationField {
    parentNodeId: string;
    xpathRelative: string;
    xsdSequenceOrder: XsdSequenceOrder;
    type: string;
    idScheme?: string;
    attributeOf?: string;
    attributes?: readonly string[];
    presetValue?: string;
}

interface SerializationNode {
    parentId?: string;
    xpathRelative: string;
    xsdSequenceOrder?: XsdSequenceOrder;
    repeatable?: boolean;
    identifierFieldId?: string;
}

interface SerializationModel {
    nodes: Record<string, SerializationNode>;
    fields: Record<string, SerializationField>;
}

function rawUrl(tag: string, path: string): string {
    return `https://raw.githubusercontent.com/OP-TED/eForms-SDK/${tag}/${path}`;
}

async function fetchText(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }
    return response.text();
}

async function fetchJson<T>(url: string): Promise<T> {
    return JSON.parse(await fetchText(url)) as T;
}

function collectFieldIds(node: {
    contentType?: string;
    id?: string;
    content?: readonly unknown[];
}): string[] {
    const ids: string[] = [];
    if (node.contentType === "field" && node.id) {
        ids.push(node.id);
    }
    for (const child of node.content ?? []) {
        ids.push(...collectFieldIds(child as typeof node));
    }
    return ids;
}

function collectHiddenPresetFieldIds(node: {
    contentType?: string;
    id?: string;
    hidden?: boolean;
    _presetValue?: unknown;
    content?: readonly unknown[];
}): string[] {
    const ids: string[] = [];
    if (
        node.contentType === "field" &&
        node.id &&
        node.hidden === true &&
        typeof node._presetValue === "string"
    ) {
        ids.push(node.id);
    }
    for (const child of node.content ?? []) {
        ids.push(...collectHiddenPresetFieldIds(child as typeof node));
    }
    return ids;
}

// eForms never lays out attribute fields — they are XML decoration, so the
// notice-type layout omits them. `unitCode` is the one attribute the author has
// to choose: it is XSD-mandatory on a measure and, unlike listName/currencyID/
// languageID/schemeName, has neither a preset nor a derivable default (a
// duration of "6" is meaningless without knowing days from months). These are
// therefore promoted into the UI metadata so the renderer can offer a picker.
function collectUnitAttributeFieldIds(
    laidOutFieldIds: readonly string[],
    fieldById: ReadonlyMap<string, EformsField>,
): string[] {
    const ids: string[] = [];

    for (const id of laidOutFieldIds) {
        for (const attributeId of fieldById.get(id)?.attributes ?? []) {
            if (fieldById.get(attributeId)?.attributeName === "unitCode") {
                ids.push(attributeId);
            }
        }
    }

    return ids;
}

// Distils the subset of the SDK physical model the UBL serializer needs: every
// field the notice can carry (author-fillable, notice metadata, their typed
// attributes, and the auto-assigned identifier of each repeatable entity) plus
// the XML node tree reachable from those fields. The result is a self-contained
// map — a field's placement is `parentNodeId` + `xpathRelative`, and its
// ancestors are followed via `nodes[*].parentId`, with `xsdSequenceOrder`
// driving sibling order.
function buildSerializationModel(
    metadata: readonly unknown[],
    content: readonly unknown[],
    fieldById: Map<string, EformsField>,
    nodeById: Map<string, EformsNode>,
): SerializationModel {
    const fieldIds = new Set<string>();
    for (const node of [...metadata, ...content]) {
        for (const id of collectFieldIds(node as { content?: unknown[] })) {
            fieldIds.add(id);
        }
    }

    const includeField = (id: string): void => {
        const field = fieldById.get(id);
        if (!field) {
            return;
        }
        fieldIds.add(id);
        for (const attributeId of field.attributes ?? []) {
            fieldIds.add(attributeId);
        }
    };

    // Pull in typed attributes of every already-listed field.
    for (const id of [...fieldIds]) {
        includeField(id);
    }

    const neededNodes = new Set<string>();
    const collectAncestorNodes = (parentNodeId: string | undefined): void => {
        let nodeId = parentNodeId;
        while (nodeId && !neededNodes.has(nodeId)) {
            neededNodes.add(nodeId);
            nodeId = nodeById.get(nodeId)?.parentId;
        }
    };
    for (const id of fieldIds) {
        collectAncestorNodes(fieldById.get(id)?.parentNodeId);
    }

    // Every repeatable entity emits an auto-assigned identifier even when the
    // author never types it, so its identifier field (and attributes) must be
    // serializable too.
    for (const nodeId of [...neededNodes]) {
        const identifierFieldId = nodeById.get(nodeId)?.identifierFieldId;
        if (identifierFieldId) {
            includeField(identifierFieldId);
            collectAncestorNodes(
                fieldById.get(identifierFieldId)?.parentNodeId,
            );
        }
    }

    const nodes: Record<string, SerializationNode> = {};
    for (const nodeId of [...neededNodes].sort(compareOrdinal)) {
        const node = nodeById.get(nodeId);
        if (!node?.xpathRelative) {
            throw new Error(
                `Node ${nodeId} has no xpathRelative in fields.json`,
            );
        }
        const entry: SerializationNode = { xpathRelative: node.xpathRelative };
        if (node.parentId) {
            entry.parentId = node.parentId;
        }
        if (node.xsdSequenceOrder) {
            entry.xsdSequenceOrder = node.xsdSequenceOrder;
        }
        if (node.repeatable) {
            entry.repeatable = true;
        }
        if (node.identifierFieldId) {
            entry.identifierFieldId = node.identifierFieldId;
        }
        nodes[nodeId] = entry;
    }

    const fields: Record<string, SerializationField> = {};
    for (const id of [...fieldIds].sort(compareOrdinal)) {
        const field = fieldById.get(id);
        if (
            !field?.parentNodeId ||
            !field.xpathRelative ||
            !field.xsdSequenceOrder
        ) {
            continue;
        }
        const entry: SerializationField = {
            parentNodeId: field.parentNodeId,
            xpathRelative: field.xpathRelative,
            xsdSequenceOrder: field.xsdSequenceOrder,
            type: field.type,
        };
        if (field.idScheme) {
            entry.idScheme = field.idScheme;
        }
        if (field.attributeOf) {
            entry.attributeOf = field.attributeOf;
        }
        if (field.attributes && field.attributes.length > 0) {
            entry.attributes = field.attributes;
        }
        if (typeof field.presetValue === "string") {
            entry.presetValue = field.presetValue;
        }
        fields[id] = entry;
    }

    return { nodes, fields };
}

function resolveCodeListId(
    field: EformsField,
    forNoticeId: string,
): string | undefined {
    if (!field.codeList) {
        return undefined;
    }
    let id = field.codeList.value?.id;
    for (const constraint of field.codeList.constraints ?? []) {
        if ((constraint.noticeTypes ?? []).includes(forNoticeId)) {
            id = constraint.value?.id ?? id;
        }
    }
    return id;
}

// eForms marks a field mandatory per notice subtype, layering subtype-specific
// constraints over a base value. A constraint carrying an EFX `condition` is
// only conditionally mandatory, so it is not distilled as a hard requirement —
// the UI schema has no "required-when" concept to represent it faithfully.
function resolveRequired(field: EformsField, forNoticeId: string): boolean {
    if (!field.mandatory) {
        return false;
    }
    let required = Boolean(field.mandatory.value);
    let conditional = false;
    for (const constraint of field.mandatory.constraints ?? []) {
        if ((constraint.noticeTypes ?? []).includes(forNoticeId)) {
            required = Boolean(constraint.value);
            conditional = typeof constraint.condition === "string";
        }
    }
    return required && !conditional;
}

// eForms hides a field via a `forbidden` rule. For this subtype the applicable
// constraint carries an EFX `condition`, which compiles to the "visible when"
// predicate (visible ⇔ not forbidden) the runtime evaluator consumes. A
// malformed or unsupported condition is logged and skipped, leaving the field
// always visible rather than failing the whole vendoring run.
function resolveVisibleWhen(
    field: EformsField,
    forNoticeId: string,
): VisibilityPredicate | undefined {
    const constraint = (field.forbidden?.constraints ?? []).find(
        (item) =>
            (item.noticeTypes ?? []).includes(forNoticeId) &&
            typeof item.condition === "string",
    );

    if (!constraint?.condition) {
        return undefined;
    }

    try {
        return negatePredicate(parseEfxCondition(constraint.condition));
    } catch (error) {
        console.warn(
            `  skipped forbidden condition for ${field.id}: ${String(error)}`,
        );
        return undefined;
    }
}

// A field whose visibility gates solely on hidden preset siblings (e.g.
// BT-01(f) on the BT-01(e) "LocalLegalBasis" identifier) must not distill an
// unconditional `mandatory` into a hard requirement: the preset — and with it
// the field's parent XML node — is only serialized once the field itself is
// answered, so TED scopes the mandatory rule to that node's existence and
// accepts a notice that omits the field entirely (no notice-level mandatory
// assert exists in the CVS schematron for such fields).
function isRequirementGatedOnHiddenPresets(
    visibleWhen: VisibilityPredicate | undefined,
    hiddenPresetFieldIds: ReadonlySet<string>,
): boolean {
    if (!visibleWhen) {
        return false;
    }
    const referenced = new Set<string>();
    collectPredicateFieldIds(visibleWhen, referenced);
    return (
        referenced.size > 0 &&
        [...referenced].every((id) => hiddenPresetFieldIds.has(id))
    );
}

// eForms marks a field mandatory-when via a `mandatory` constraint that carries
// an EFX `condition` for this subtype. Unlike `forbidden`, the condition is the
// "required when" predicate as-is (no negation). Unconditional mandatory stays
// with `resolveRequired`; this only handles the conditional case.
function resolveRequiredWhen(
    field: EformsField,
    forNoticeId: string,
): VisibilityPredicate | undefined {
    const constraint = (field.mandatory?.constraints ?? []).find(
        (item) =>
            (item.noticeTypes ?? []).includes(forNoticeId) &&
            typeof item.condition === "string",
    );

    if (!constraint?.condition) {
        return undefined;
    }

    try {
        return parseEfxCondition(constraint.condition);
    } catch (error) {
        console.warn(
            `  skipped mandatory condition for ${field.id}: ${String(error)}`,
        );
        return undefined;
    }
}

// A `forbidden`/`mandatory` condition can gate on codelist membership (e.g.
// `BT-514 in (nuts-country)`), where the parenthesised token is a codelist id,
// not a literal code. Those referenced codelists must be vendored too so the
// schema compiler can expand the reference to its member codes; anything that is
// not a known codelist id (an ordinary literal like `open`) is left alone.
function collectReferencedCodelists(
    predicate: VisibilityPredicate,
    knownCodelists: Map<string, string>,
    into: Set<string>,
): void {
    switch (predicate.op) {
        case "and":
        case "or":
            for (const operand of predicate.operands) {
                collectReferencedCodelists(operand, knownCodelists, into);
            }
            break;
        case "not":
            collectReferencedCodelists(predicate.operand, knownCodelists, into);
            break;
        case "in":
        case "notIn":
            for (const value of predicate.values) {
                if (knownCodelists.has(value)) {
                    into.add(value);
                }
            }
            break;
    }
}

function parseGenericode(
    xml: string,
): { value: string; en: string; bg: string }[] {
    const rows: { value: string; en: string; bg: string }[] = [];
    const rowRegex = /<Row>([\s\S]*?)<\/Row>/g;
    const valueRegex =
        /<Value\s+ColumnRef="([^"]+)">\s*<SimpleValue>([\s\S]*?)<\/SimpleValue>/g;
    let rowMatch = rowRegex.exec(xml);
    while (rowMatch !== null) {
        const columns: Record<string, string> = {};
        let valueMatch = valueRegex.exec(rowMatch[1]);
        while (valueMatch !== null) {
            columns[valueMatch[1]] = decodeEntities(valueMatch[2].trim());
            valueMatch = valueRegex.exec(rowMatch[1]);
        }
        if (columns.code) {
            rows.push({
                value: columns.code,
                en: columns.eng_label ?? "",
                bg: columns.bul_label ?? "",
            });
        }
        rowMatch = rowRegex.exec(xml);
    }
    return rows;
}

interface VendoredNotice {
    readonly noticeId: string;
    readonly metadata?: readonly unknown[];
    readonly content?: readonly unknown[];
}

// Every notice type already vendored for a tag, lowest id first, so a fetch run
// re-distills all of them from the fields.json it just downloaded.
function readVendoredNotices(versionDir: string): VendoredNotice[] {
    const dir = join(versionDir, "notice-types");

    return readdirSync(dir)
        .filter((file) => file.endsWith(".json"))
        .map((file) => ({
            noticeId: file.replace(/\.json$/, ""),
            ...(JSON.parse(readFileSync(join(dir, file), "utf8")) as {
                metadata?: readonly unknown[];
                content?: readonly unknown[];
            }),
        }))
        .sort((left, right) =>
            left.noticeId.localeCompare(right.noticeId, undefined, {
                numeric: true,
            }),
        );
}

interface DistilledNotice {
    readonly fieldMetadata: Record<string, DistilledField>;
    readonly neededCodelists: ReadonlySet<string>;
    readonly unitFieldIds: readonly string[];
}

function distillNotice(
    notice: VendoredNotice,
    fieldById: Map<string, EformsField>,
    filenameById: Map<string, string>,
): DistilledNotice {
    const noticeId = notice.noticeId;
    const laidOutFieldIds = collectFieldIds({ content: notice.content });
    const laidOutFieldIdSet = new Set(laidOutFieldIds);
    const unitFieldIds = collectUnitAttributeFieldIds(
        laidOutFieldIds,
        fieldById,
    ).filter((id) => !laidOutFieldIdSet.has(id));
    const fieldIds = [...new Set([...laidOutFieldIds, ...unitFieldIds])];
    const hiddenPresetFieldIds: ReadonlySet<string> = new Set(
        collectHiddenPresetFieldIds({ content: notice.content }),
    );
    const fieldMetadata: Record<string, DistilledField> = {};
    const neededCodelists = new Set<string>();
    for (const id of fieldIds) {
        const field = fieldById.get(id);
        if (!field) {
            continue;
        }
        const entry: DistilledField = { type: field.type };
        const codeListId = resolveCodeListId(field, noticeId);
        if (codeListId) {
            entry.codeListId = codeListId;
            neededCodelists.add(codeListId);
        }
        if (typeof field.maxLength === "number") {
            entry.maxLength = field.maxLength;
        }
        const visibleWhen = resolveVisibleWhen(field, noticeId);
        if (
            resolveRequired(field, noticeId) &&
            !isRequirementGatedOnHiddenPresets(
                visibleWhen,
                hiddenPresetFieldIds,
            )
        ) {
            entry.required = true;
        }
        if (field.idScheme) {
            entry.idScheme = field.idScheme;
        }
        if (field.idSchemes && field.idSchemes.length > 0) {
            entry.idSchemes = field.idSchemes;
        }
        if (visibleWhen) {
            entry.visibleWhen = visibleWhen;
        }
        const requiredWhen = resolveRequiredWhen(field, noticeId);
        if (requiredWhen) {
            entry.requiredWhen = requiredWhen;
        }
        for (const predicate of [visibleWhen, requiredWhen]) {
            if (predicate) {
                collectReferencedCodelists(
                    predicate,
                    filenameById,
                    neededCodelists,
                );
            }
        }
        if (typeof field.pattern?.value === "string") {
            entry.pattern = field.pattern.value;
        }
        if (typeof field.numericRange?.value?.minNumber === "number") {
            entry.min = field.numericRange.value.minNumber;
        }
        if (typeof field.numericRange?.value?.maxNumber === "number") {
            entry.max = field.numericRange.value.maxNumber;
        }
        // Pair a unit selector with the measure it decorates, in both
        // directions, so the renderer can place the two controls together.
        if (field.attributeName === "unitCode" && field.attributeOf) {
            entry.unitOf = field.attributeOf;
            // The SDK marks no attribute field mandatory, but `unitCode` is
            // XSD-mandatory on a populated measure, and the measure's own
            // rules decide when that is — so the unit mirrors them.
            const measure = fieldById.get(field.attributeOf);
            if (measure) {
                const measureVisibleWhen = resolveVisibleWhen(
                    measure,
                    noticeId,
                );
                if (measureVisibleWhen) {
                    entry.visibleWhen = measureVisibleWhen;
                }
                const measureRequired =
                    resolveRequired(measure, noticeId) &&
                    !isRequirementGatedOnHiddenPresets(
                        measureVisibleWhen,
                        hiddenPresetFieldIds,
                    );
                const measureRequiredWhen = resolveRequiredWhen(
                    measure,
                    noticeId,
                );
                if (measureRequired) {
                    entry.required = true;
                } else if (measureRequiredWhen) {
                    entry.requiredWhen = measureRequiredWhen;
                }
            }
        }
        // Only measures whose unit the SDK does *not* lay out get an inline
        // selector; where the layout already carries the unit as a field of its
        // own (BT-625-Lot next to BT-25-Lot), pairing it here as well would
        // render two controls writing the same answer key.
        const unitFieldId = (field.attributes ?? []).find(
            (attributeId) =>
                fieldById.get(attributeId)?.attributeName === "unitCode" &&
                !laidOutFieldIdSet.has(attributeId),
        );
        if (unitFieldId) {
            entry.unitFieldId = unitFieldId;
        }
        fieldMetadata[id] = entry;
    }

    return { fieldMetadata, neededCodelists, unitFieldIds };
}

async function fetchAndDistill(tag: string): Promise<void> {
    const versionDir = join(assetsDir, tag);
    mkdirSync(join(versionDir, "notice-types"), { recursive: true });
    mkdirSync(join(versionDir, "codelists"), { recursive: true });
    mkdirSync(join(versionDir, "field-metadata"), { recursive: true });

    console.log(`Fetching notice type ${noticeIdToFetch} for SDK ${tag}…`);
    const fetched = await fetchJson<unknown>(
        rawUrl(tag, `notice-types/${noticeIdToFetch}.json`),
    );
    writeFileSync(
        join(versionDir, "notice-types", `${noticeIdToFetch}.json`),
        `${JSON.stringify(fetched, null, 2)}\n`,
    );

    console.log("Fetching fields.json + codelists index…");
    const fieldsDoc = await fetchJson<{
        fields: EformsField[];
        xmlStructure: EformsNode[];
    }>(rawUrl(tag, "fields/fields.json"));
    const codelistIndex = (
        await fetchJson<{
            codelists: { id: string; filename: string }[];
        }>(rawUrl(tag, "codelists/codelists.json"))
    ).codelists;
    const filenameById = new Map(
        codelistIndex.map((entry) => [entry.id, entry.filename]),
    );
    const fieldById = new Map(
        fieldsDoc.fields.map((field) => [field.id, field]),
    );

    console.log("Fetching label translations…");
    const [fieldEn, fieldBg, groupEn, groupBg] = await Promise.all(
        ["field_en", "field_bg", "group_en", "group_bg"].map((name) =>
            fetchText(rawUrl(tag, `translations/${name}.xml`)),
        ),
    );

    const notices = readVendoredNotices(versionDir);
    const neededCodelists = new Set<string>();
    const labelContent: LabelContentNode[] = [];
    const modelMetadata: unknown[] = [];
    const modelContent: unknown[] = [];

    for (const notice of notices) {
        const distilled = distillNotice(notice, fieldById, filenameById);
        writeFileSync(
            join(versionDir, "field-metadata", `${notice.noticeId}.json`),
            `${JSON.stringify(distilled.fieldMetadata, null, 2)}\n`,
        );
        console.log(
            `  field-metadata/${notice.noticeId}.json: ${Object.keys(distilled.fieldMetadata).length} fields`,
        );
        for (const codeListId of distilled.neededCodelists) {
            neededCodelists.add(codeListId);
        }
        labelContent.push(
            ...((notice.content ?? []) as readonly LabelContentNode[]),
            // Unit selectors are not laid out by the SDK, so they carry no
            // content node — synthesise one each so they pick up the same
            // `field|name|<id>` translations as every other field.
            ...distilled.unitFieldIds.map((id) => ({
                contentType: "field",
                id,
            })),
        );
        modelMetadata.push(...(notice.metadata ?? []));
        modelContent.push(...(notice.content ?? []));
    }

    const { labels, missingEn, missingBg } = buildLabelTranslations(
        labelContent,
        {
            en: new Map([
                ...parseLabelNameEntries(fieldEn),
                ...parseLabelNameEntries(groupEn),
            ]),
            bg: new Map([
                ...parseLabelNameEntries(fieldBg),
                ...parseLabelNameEntries(groupBg),
            ]),
        },
    );
    writeFileSync(
        join(versionDir, "labels.json"),
        `${JSON.stringify(labels, null, 2)}\n`,
    );
    console.log(
        `  labels.json: ${Object.keys(labels).length} labels (en fallbacks: ${missingEn.length}, bg fallbacks: ${missingBg.length})`,
    );

    const serializationModel = buildSerializationModel(
        modelMetadata,
        modelContent,
        fieldById,
        new Map(fieldsDoc.xmlStructure.map((node) => [node.id, node])),
    );
    writeFileSync(
        join(versionDir, "serialization-model.json"),
        `${JSON.stringify(serializationModel, null, 2)}\n`,
    );
    console.log(
        `  serialization-model.json: ${Object.keys(serializationModel.nodes).length} nodes, ${Object.keys(serializationModel.fields).length} fields`,
    );

    for (const codeListId of [...neededCodelists].sort(compareOrdinal)) {
        const filename = filenameById.get(codeListId);
        if (!filename) {
            console.warn(`  no index entry for codelist ${codeListId}`);
            continue;
        }
        const rows = parseGenericode(
            await fetchText(rawUrl(tag, `codelists/${filename}`)),
        );
        const serialized =
            rows.length > compactCodelistThreshold
                ? JSON.stringify(rows)
                : JSON.stringify(rows, null, 2);
        writeFileSync(
            join(versionDir, "codelists", `${codeListId}.json`),
            `${serialized}\n`,
        );
    }
    console.log(`  codelists: ${neededCodelists.size} written`);
}

function listVersions(): string[] {
    if (!existsSync(assetsDir)) {
        return [];
    }
    return readdirSync(assetsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort(compareOrdinal);
}

function importIdentifier(...parts: string[]): string {
    return parts.join("_").replaceAll(/[^a-zA-Z0-9]/g, "_");
}

const generatedHeader =
    "// GENERATED by `pnpm sdk:vendor` — do not edit by hand.\n\n";

function regenerateNoticeTypes(versions: string[]): void {
    const imports: string[] = [];
    const versionEntries: string[] = [];
    for (const version of versions) {
        const dir = join(assetsDir, version, "notice-types");
        if (!existsSync(dir)) {
            continue;
        }
        const entries: string[] = [];
        for (const file of readdirSync(dir).filter((f) =>
            f.endsWith(".json"),
        )) {
            const id = file.replace(/\.json$/, "");
            const binding = importIdentifier("noticeType", version, id);
            imports.push(
                `import ${binding} from "../../assets/${version}/notice-types/${file}";`,
            );
            entries.push(`        "${id}": ${binding},`);
        }
        versionEntries.push(
            `    "${version}": {\n${entries.join("\n")}\n    },`,
        );
    }
    writeFileSync(
        join(generatedDir, "notice-types.generated.ts"),
        `${generatedHeader}${imports.join("\n")}\n\nexport const vendoredNoticeTypes: Record<\n    string,\n    Record<string, unknown>\n> = {\n${versionEntries.join("\n")}\n};\n`,
    );
}

function regenerateFieldMetadata(versions: string[]): void {
    const imports: string[] = [];
    const versionEntries: string[] = [];
    for (const version of versions) {
        const dir = join(assetsDir, version, "field-metadata");
        if (!existsSync(dir)) {
            continue;
        }
        const entries: string[] = [];
        for (const file of readdirSync(dir)
            .filter((f) => f.endsWith(".json"))
            .sort(compareOrdinal)) {
            const id = file.replace(/\.json$/, "");
            const binding = importIdentifier("fieldMetadata", version, id);
            imports.push(
                `import ${binding} from "../../assets/${version}/field-metadata/${file}";`,
            );
            entries.push(`        "${id}": ${binding},`);
        }
        versionEntries.push(
            `    "${version}": {\n${entries.join("\n")}\n    },`,
        );
    }
    writeFileSync(
        join(generatedDir, "field-metadata.generated.ts"),
        `${generatedHeader}${imports.join("\n")}\n\nexport const vendoredFieldMetadata: Record<\n    string,\n    Record<string, Record<string, unknown>>\n> = {\n${versionEntries.join("\n")}\n};\n`,
    );
}

function regenerateSerializationModel(versions: string[]): void {
    const imports: string[] = [];
    const versionEntries: string[] = [];
    for (const version of versions) {
        const file = join(assetsDir, version, "serialization-model.json");
        if (!existsSync(file)) {
            continue;
        }
        const binding = importIdentifier("serializationModel", version);
        imports.push(
            `import ${binding} from "../../assets/${version}/serialization-model.json";`,
        );
        versionEntries.push(`    "${version}": ${binding},`);
    }
    writeFileSync(
        join(generatedDir, "serialization-model.generated.ts"),
        `${generatedHeader}${imports.join("\n")}\n\nexport const vendoredSerializationModels: Record<\n    string,\n    unknown\n> = {\n${versionEntries.join("\n")}\n};\n`,
    );
}

function regenerateCodelists(versions: string[]): void {
    const imports: string[] = [];
    const versionEntries: string[] = [];
    for (const version of versions) {
        const dir = join(assetsDir, version, "codelists");
        if (!existsSync(dir)) {
            continue;
        }
        const entries: string[] = [];
        for (const file of readdirSync(dir)
            .filter((f) => f.endsWith(".json"))
            .sort(compareOrdinal)) {
            const id = file.replace(/\.json$/, "");
            const binding = importIdentifier("codelist", version, id);
            imports.push(
                `import ${binding} from "../../assets/${version}/codelists/${file}";`,
            );
            entries.push(`        "${id}": ${binding},`);
        }
        versionEntries.push(
            `    "${version}": {\n${entries.join("\n")}\n    },`,
        );
    }
    writeFileSync(
        join(generatedDir, "codelists.generated.ts"),
        `${generatedHeader}${imports.join("\n")}\n\nexport interface VendoredCode {\n    readonly value: string;\n    readonly en: string;\n    readonly bg: string;\n}\n\nexport const vendoredCodelists: Record<\n    string,\n    Record<string, readonly VendoredCode[]>\n> = {\n${versionEntries.join("\n")}\n};\n`,
    );
}

const localizationDir = join(
    process.cwd(),
    "src",
    "building-blocks",
    "application",
    "localization",
);
const languagesDir = join(process.cwd(), "public", "languages");

// Labels from every vendored version, later (sorted) versions winning, so the
// keyword set covers all vendored notice types even when only one version was
// just fetched. Assets vendored before labels existed degrade to notice-type
// descriptions until their tag is re-fetched.
function collectLabelTranslations(
    versions: string[],
): Map<string, LabelTranslation> {
    const labelsById = new Map<string, LabelTranslation>();
    for (const version of versions) {
        const labelsFile = join(assetsDir, version, "labels.json");
        const labels = existsSync(labelsFile)
            ? (JSON.parse(readFileSync(labelsFile, "utf8")) as Record<
                  string,
                  LabelTranslation
              >)
            : deriveLabelsFromNoticeTypes(version);
        for (const [id, label] of Object.entries(labels)) {
            labelsById.set(id, label);
        }
    }
    return labelsById;
}

function deriveLabelsFromNoticeTypes(
    version: string,
): Record<string, LabelTranslation> {
    console.warn(
        `  no labels.json for ${version} — deriving labels from notice-type descriptions; rerun \`pnpm sdk:vendor ${version} <noticeId>\` to fetch SDK translations`,
    );
    const noticeTypesDir = join(assetsDir, version, "notice-types");
    const labels: Record<string, LabelTranslation> = {};
    if (!existsSync(noticeTypesDir)) {
        return labels;
    }
    const emptyEntries = {
        en: new Map<string, string>(),
        bg: new Map<string, string>(),
    };
    for (const file of readdirSync(noticeTypesDir).filter((f) =>
        f.endsWith(".json"),
    )) {
        const notice = JSON.parse(
            readFileSync(join(noticeTypesDir, file), "utf8"),
        ) as { content?: readonly LabelContentNode[] };
        Object.assign(
            labels,
            buildLabelTranslations(notice.content ?? [], emptyEntries).labels,
        );
    }
    return labels;
}

function regeneratePublicationFormKeywords(
    labelsById: ReadonlyMap<string, LabelTranslation>,
): void {
    const keywords = [...labelsById.keys()]
        .sort(compareOrdinal)
        .map((id) => `    "${publicationFormLabelKeyword(id)}",`);
    writeFileSync(
        join(localizationDir, "publication-form-keywords.generated.ts"),
        `${generatedHeader}export const publicationFormKeywords = [\n${keywords.join("\n")}\n] as const;\n`,
    );
    console.log(
        `  publication-form-keywords.generated.ts: ${keywords.length} keywords`,
    );
}

const catalogueLocales: ReadonlyMap<string, keyof LabelTranslation> = new Map([
    ["bg.json", "bg"],
    ["en.json", "en"],
]);

function mergeLanguageCatalogues(
    labelsById: ReadonlyMap<string, LabelTranslation>,
): void {
    const fileNames = readdirSync(languagesDir)
        .filter((file) => file.endsWith(".json"))
        .sort(compareOrdinal);
    for (const fileName of fileNames) {
        const locale = catalogueLocales.get(fileName);
        if (!locale) {
            console.warn(
                `  ${fileName}: skipped — not a supported locale catalogue`,
            );
            continue;
        }
        const expectedEntries = new Map<string, string>();
        for (const [id, label] of labelsById) {
            expectedEntries.set(publicationFormLabelKeyword(id), label[locale]);
        }
        const filePath = join(languagesDir, fileName);
        const catalogue = JSON.parse(readFileSync(filePath, "utf8")) as Record<
            string,
            string
        >;
        const plan = planCatalogueMerge(
            catalogue,
            expectedEntries,
            publicationFormLabelKeywordPrefix,
        );
        writeFileSync(filePath, `${JSON.stringify(plan.next, null, 4)}\n`);
        console.log(
            `  ${fileName}: +${plan.addedKeys.length} added, ${plan.prunedKeys.length} pruned, existing values untouched`,
        );
    }
}

if (tagArg) {
    await fetchAndDistill(tagArg);
}

mkdirSync(generatedDir, { recursive: true });
const versions = listVersions();
if (versions.length === 0) {
    throw new Error(`No vendored SDK versions found under ${assetsDir}.`);
}
regenerateNoticeTypes(versions);
regenerateFieldMetadata(versions);
regenerateSerializationModel(versions);
regenerateCodelists(versions);
const labelTranslations = collectLabelTranslations(versions);
regeneratePublicationFormKeywords(labelTranslations);
mergeLanguageCatalogues(labelTranslations);
console.log(`Regenerated loader maps for versions: ${versions.join(", ")}`);
