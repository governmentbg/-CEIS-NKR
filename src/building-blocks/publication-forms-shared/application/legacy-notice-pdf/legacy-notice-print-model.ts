import type {
    LegacyNoticeBlock,
    LegacyNoticeCondition,
    LegacyNoticeCurrency,
    LegacyNoticeLayout,
    LegacyNoticePart,
    LegacyNoticeValue,
    LegacyNoticeValueFormat,
} from "./legacy-notice-layout";
import {
    collectValuePaths,
    type LegacyXmlElement,
    selectElements,
} from "./legacy-notice-xml";

// A label is a literal of a line that also holds values, such as «Размер(BGN)»
// or an item's number; the preview set those in bold. A line of literals
// alone is content, and its segments are values.
export type LegacyNoticeSegmentKind = "value" | "label" | "empty";

export interface LegacyNoticeSegment {
    readonly text: string;
    readonly kind: LegacyNoticeSegmentKind;
}

export type LegacyNoticeLine = readonly LegacyNoticeSegment[];

export type LegacyNoticePrintBlock =
    | {
          readonly kind: "field";
          readonly label: string | null;
          readonly lines: readonly LegacyNoticeLine[];
          readonly inline: boolean;
      }
    | { readonly kind: "heading"; readonly label: string }
    | {
          readonly kind: "table";
          readonly label: string | null;
          readonly headers: readonly string[];
          readonly rows: readonly (readonly LegacyNoticeLine[])[];
          readonly emptyText: string | null;
      }
    | {
          readonly kind: "grid";
          readonly label: string | null;
          readonly cells: readonly {
              readonly label: string;
              readonly value: LegacyNoticeLine;
          }[];
      };

export interface LegacyNoticePrintSection {
    readonly heading: string;
    readonly blocks: readonly LegacyNoticePrintBlock[];
}

export interface LegacyNoticePrintModel {
    readonly title: string;
    readonly subtitles: readonly string[];
    readonly sections: readonly LegacyNoticePrintSection[];
}

export interface LegacyNoticePrintResult {
    readonly model: LegacyNoticePrintModel;
    // Paths holding a value that the layout neither printed nor listed as not
    // printed; a non-empty list fails the form (ADR migration-0010,
    // "Completeness").
    readonly unmappedPaths: readonly string[];
}

const currencyPlaceholder = "{currency}";
const emptyNomenclatureId = "00000000-0000-0000-0000-000000000000";
const importPlaceholderDate = "1970-01-01";
const nomenclatureChildren = ["Id", "Name", "Code"];
const yesNoText: Readonly<Record<string, string>> = {
    true: "Да",
    false: "Не",
};

const currencyTexts: Readonly<Record<LegacyNoticeCurrency, string>> = {
    BGN: "лв.",
    EUR: "евро",
};

class PrintContext {
    readonly coveredPaths = new Set<string>();
    readonly currencyText: string;

    constructor(
        readonly layout: LegacyNoticeLayout,
        currency: LegacyNoticeCurrency,
    ) {
        this.currencyText = currencyTexts[currency];
    }

    literal(text: string): string {
        return text.replaceAll(currencyPlaceholder, this.currencyText);
    }
}

export function buildLegacyNoticePrintModel(
    layout: LegacyNoticeLayout,
    root: LegacyXmlElement,
    currency: LegacyNoticeCurrency,
): LegacyNoticePrintResult {
    const context = new PrintContext(layout, currency);
    const [title = "", ...subtitles] = layout.title.map((parts) =>
        resolveParts(context, root, parts)
            .map((segment) => (segment.kind === "empty" ? "" : segment.text))
            .join("")
            .trim(),
    );
    const sections = layout.sections
        .filter(
            (section) => !section.when || matchesCondition(root, section.when),
        )
        .map((section) => ({
            heading: context.literal(section.heading),
            blocks: resolveBlocks(context, root, section.blocks),
        }));

    return {
        model: { title, subtitles: subtitles.filter(Boolean), sections },
        unmappedPaths: findUnmappedPaths(context, root),
    };
}

function findUnmappedPaths(
    context: PrintContext,
    root: LegacyXmlElement,
): string[] {
    const { notPrinted } = context.layout;

    return [...collectValuePaths(root)]
        .filter(
            (path) =>
                !context.coveredPaths.has(path) &&
                !notPrinted.some(
                    (excluded) =>
                        path === excluded || path.startsWith(`${excluded}/`),
                ),
        )
        .sort();
}

function resolveBlocks(
    context: PrintContext,
    element: LegacyXmlElement,
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticePrintBlock[] {
    return blocks.flatMap((block) => resolveBlock(context, element, block));
}

function resolveBlock(
    context: PrintContext,
    element: LegacyXmlElement,
    block: LegacyNoticeBlock,
): LegacyNoticePrintBlock[] {
    const label =
        block.kind === "when" || block.kind === "repeat"
            ? null
            : optionalLiteral(context, block.label);

    switch (block.kind) {
        case "when":
            return resolveBlocks(
                context,
                element,
                matchesCondition(element, block.condition)
                    ? block.blocks
                    : (block.otherwise ?? []),
            );
        case "repeat":
            return selectElements(element, block.path).flatMap((item) =>
                resolveBlocks(context, item, block.blocks),
            );
        case "heading":
            return [{ kind: "heading", label: context.literal(block.label) }];
        case "field":
            return [
                {
                    kind: "field",
                    label,
                    lines: [
                        resolveLine(context, element, block.parts, block.empty),
                    ],
                    inline: block.inline ?? false,
                },
            ];
        case "list":
            return [
                {
                    kind: "field",
                    label,
                    lines: resolveList(context, element, block),
                    inline: false,
                },
            ];
        case "table":
            return [resolveTable(context, element, block, label)];
        case "grid":
            return [
                {
                    kind: "grid",
                    label,
                    cells: block.cells.map((cell) => ({
                        label: context.literal(cell.label),
                        value: resolveLine(
                            context,
                            element,
                            cell.parts,
                            cell.empty,
                        ),
                    })),
                },
            ];
    }
}

function optionalLiteral(
    context: PrintContext,
    text: string | undefined,
): string | null {
    return text === undefined ? null : context.literal(text);
}

function resolveList(
    context: PrintContext,
    element: LegacyXmlElement,
    block: Extract<LegacyNoticeBlock, { kind: "list" }>,
): LegacyNoticeLine[] {
    const lines = selectElements(element, block.path)
        .map((item) => resolveParts(context, item, block.parts))
        .filter((segments) => hasValue(block.parts, segments))
        .map((segments, index) =>
            block.number
                ? [numberSegment(block.number, index), ...segments]
                : segments,
        );

    return lines.length > 0 ? lines : [[emptySegment(context, block.empty)]];
}

function resolveTable(
    context: PrintContext,
    element: LegacyXmlElement,
    block: Extract<LegacyNoticeBlock, { kind: "table" }>,
    label: string | null,
): LegacyNoticePrintBlock {
    const rows = selectElements(element, block.path)
        .map((item) =>
            block.columns.map((column) => ({
                parts: column.parts,
                segments: resolveParts(context, item, column.parts),
                empty: column.empty,
            })),
        )
        .filter((cells) =>
            cells.some((cell) => hasValue(cell.parts, cell.segments)),
        )
        .map((cells) =>
            cells.map((cell) =>
                hasValue(cell.parts, cell.segments)
                    ? cell.segments
                    : [emptySegment(context, cell.empty)],
            ),
        )
        .map((cells, index) =>
            block.number
                ? [[numberSegment(block.number, index)], ...cells]
                : cells,
        );
    const headers = block.columns.map((column) =>
        context.literal(column.header),
    );

    const emptyText = context.literal(block.empty ?? context.layout.emptyText);

    return {
        kind: "table",
        label,
        headers: block.number
            ? [context.literal(block.numberHeader ?? ""), ...headers]
            : headers,
        rows,
        emptyText: rows.length > 0 || emptyText === "" ? null : emptyText,
    };
}

function numberSegment(template: string, index: number): LegacyNoticeSegment {
    return {
        text: `${template.replace("#", String(index + 1))} `,
        kind: "label",
    };
}

function emptySegment(
    context: PrintContext,
    text: string | undefined,
): LegacyNoticeSegment {
    return {
        text: context.literal(text ?? context.layout.emptyText),
        kind: "empty",
    };
}

// Literal words around values are not content: a line has a value only when
// one of its value parts does, or when it is made of literals alone.
function hasValue(
    parts: readonly LegacyNoticePart[],
    segments: LegacyNoticeLine,
): boolean {
    const valueIndexes = parts.flatMap((part, index) =>
        typeof part === "string" ? [] : [index],
    );

    if (valueIndexes.length === 0) {
        return parts.length > 0;
    }

    return valueIndexes.some((index) => segments[index]?.kind === "value");
}

// A line whose values are all empty prints only the empty text, never its
// connecting words around nothing.
function resolveLine(
    context: PrintContext,
    element: LegacyXmlElement,
    parts: readonly LegacyNoticePart[],
    empty?: string,
): LegacyNoticeLine {
    const segments = resolveParts(context, element, parts);

    return hasValue(parts, segments)
        ? segments
        : [emptySegment(context, empty)];
}

function resolveParts(
    context: PrintContext,
    element: LegacyXmlElement,
    parts: readonly LegacyNoticePart[],
): LegacyNoticeSegment[] {
    const literalKind = parts.some((part) => typeof part !== "string")
        ? "label"
        : "value";

    return parts.map((part) => {
        if (typeof part === "string") {
            return { text: context.literal(part), kind: literalKind };
        }

        const text = resolveValue(context, element, part);

        return text === ""
            ? emptySegment(context, undefined)
            : { text, kind: "value" };
    });
}

function resolveValue(
    context: PrintContext,
    element: LegacyXmlElement,
    value: LegacyNoticeValue,
): string {
    const format = value.format ?? "text";
    const texts = selectElements(element, value.path)
        .map((match) => {
            markCovered(context, match, format);

            return formatValue(
                value.field === undefined
                    ? match
                    : pickPackedField(match, value.field),
                format,
                context.currencyText,
            );
        })
        .filter(Boolean);
    const text = texts.join(value.join ?? ", ");

    if (!value.map || text === "") {
        return text;
    }

    const mapped = value.map[text];

    if (mapped === undefined) {
        throw new Error(
            `No text is transcribed for "${text}" at ${value.path}.`,
        );
    }

    return mapped;
}

function markCovered(
    context: PrintContext,
    element: LegacyXmlElement,
    format: LegacyNoticeValueFormat,
): void {
    context.coveredPaths.add(element.path);

    if (format === "name" || format === "codeName") {
        for (const child of nomenclatureChildren) {
            context.coveredPaths.add(`${element.path}/${child}`);
        }
    }
}

function pickPackedField(
    element: LegacyXmlElement,
    field: number,
): LegacyXmlElement {
    const fields = element.text.replace(/;$/, "").split("|");

    return { ...element, text: fields[field]?.trim() ?? "" };
}

function matchesCondition(
    element: LegacyXmlElement,
    condition: LegacyNoticeCondition,
): boolean {
    if ("any" in condition) {
        return condition.any.some((each) => matchesCondition(element, each));
    }

    const { path, equals, differsFrom, exists } = condition;

    if (differsFrom !== undefined) {
        return (
            conditionValues(element, path).join("\n") !==
            conditionValues(element, differsFrom).join("\n")
        );
    }

    if (exists) {
        return selectElements(element, path).length > 0;
    }

    const values = conditionValues(element, path);

    return equals
        ? values.some((value) => equals.includes(value))
        : values.length > 0;
}

function conditionValues(element: LegacyXmlElement, path: string): string[] {
    return selectElements(element, path)
        .map((match) => childText(match, "Name") || match.text)
        .filter(Boolean);
}

function childText(element: LegacyXmlElement, name: string): string {
    return element.children.find((child) => child.name === name)?.text ?? "";
}

function formatValue(
    element: LegacyXmlElement,
    format: LegacyNoticeValueFormat,
    currencyText: string,
): string {
    switch (format) {
        case "text":
            return element.text;
        case "name":
            return formatName(element);
        case "codeName":
            return formatCodeName(element);
        case "date":
            return formatDate(element, false);
        case "dateTime":
            return formatDate(element, true);
        case "time":
            return formatTime(element);
        case "yesNo":
            return formatYesNo(element);
        case "amount":
            return formatAmount(element, currencyText);
    }
}

function formatName(element: LegacyXmlElement): string {
    const name = childText(element, "Name");

    if (name === "" && childText(element, "Id") === emptyNomenclatureId) {
        return "";
    }

    return name;
}

function formatCodeName(element: LegacyXmlElement): string {
    const name = formatName(element);
    const code = childText(element, "Code");

    return code && name ? `${code} | ${name}` : code || name;
}

const datePattern = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;

function formatDate(element: LegacyXmlElement, withTime: boolean): string {
    if (element.text === "") {
        return "";
    }

    const match = datePattern.exec(element.text);

    if (!match) {
        throw new Error(`"${element.text}" at ${element.path} is not a date.`);
    }

    const [, year, month, day, hours = "00", minutes = "00"] = match;

    if (`${year}-${month}-${day}` === importPlaceholderDate) {
        return "";
    }

    const date = `${day}.${month}.${year}`;

    return withTime ? `${date}, ${hours}:${minutes}` : date;
}

function formatYesNo(element: LegacyXmlElement): string {
    if (element.text === "") {
        return "";
    }

    const text = yesNoText[element.text.toLowerCase()];

    if (text === undefined) {
        throw new Error(`"${element.text}" at ${element.path} is not yes/no.`);
    }

    return text;
}

const amountPattern = /^(-?)(\d+)(?:\.(\d+))?$/;
const groupSeparator = " ";

function formatAmount(element: LegacyXmlElement, currencyText: string): string {
    if (element.text === "") {
        return "";
    }

    const match = amountPattern.exec(element.text);

    if (!match) {
        throw new Error(
            `"${element.text}" at ${element.path} is not an amount.`,
        );
    }

    const [, sign, integer = "", fraction = ""] = match;
    const grouped = integer.replaceAll(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);

    return `${sign}${grouped},${fraction.padEnd(2, "0")}${groupSeparator}${currencyText}`;
}

const timePattern = /T(\d{2}:\d{2}:\d{2})/;

// The legacy application stored a time of day as a .NET DateTime on 0001-01-01.
function formatTime(element: LegacyXmlElement): string {
    if (element.text === "") {
        return "";
    }

    const match = timePattern.exec(element.text);

    if (!match?.[1]) {
        throw new Error(`"${element.text}" at ${element.path} is not a time.`);
    }

    return match[1];
}
