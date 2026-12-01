import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { PdfText, pdfSerifFontFamily } from "../../../pdf";
import type {
    LegacyNoticeLine,
    LegacyNoticePrintBlock,
    LegacyNoticePrintModel,
    LegacyNoticeSegment,
} from "./legacy-notice-print-model";

const styles = StyleSheet.create({
    page: {
        fontFamily: pdfSerifFontFamily,
        fontSize: 10,
        lineHeight: 1.4,
        paddingTop: 48,
        paddingBottom: 56,
        paddingHorizontal: 56,
        color: "#111111",
    },
    title: {
        fontSize: 12,
        fontWeight: "bold",
        textAlign: "center",
    },
    subtitle: {
        textAlign: "center",
        marginTop: 2,
    },
    section: {
        marginTop: 14,
    },
    sectionHeading: {
        fontSize: 11,
        fontWeight: "bold",
        marginBottom: 6,
    },
    block: {
        marginBottom: 6,
    },
    label: {
        fontWeight: "bold",
    },
    empty: {
        fontStyle: "italic",
    },
    tableRow: {
        marginTop: 4,
        paddingLeft: 8,
        borderLeftWidth: 1,
        borderLeftColor: "#999999",
    },
    // Explicit height for the reason given in publication-form-document.pdf.tsx:
    // an absolutely positioned node with an automatic height breaks pagination.
    pageNumber: {
        position: "absolute",
        bottom: 28,
        left: 56,
        right: 56,
        height: 14,
        textAlign: "center",
        fontSize: 9,
        color: "#666666",
    },
});

const labelPresenceAhead = 28;

const segmentStyles = {
    value: undefined,
    label: styles.label,
    empty: styles.empty,
} as const;

// @react-pdf draws the first word of a text run as boxes when it follows
// another run with no whitespace between them («Гаранция» + «Парична…»), so
// neighbouring segments of the same style are joined into one run.
function mergeSegments(line: LegacyNoticeLine): LegacyNoticeLine {
    return line.reduce<LegacyNoticeSegment[]>((merged, segment) => {
        const previous = merged.at(-1);

        if (previous?.kind === segment.kind) {
            merged[merged.length - 1] = {
                text: previous.text + segment.text,
                kind: segment.kind,
            };
        } else {
            merged.push(segment);
        }

        return merged;
    }, []);
}

function Segments({
    line,
}: {
    readonly line: LegacyNoticeLine;
}): ReactElement[] {
    return mergeSegments(line).map((segment, index) => (
        <PdfText
            // biome-ignore lint/suspicious/noArrayIndexKey: segments are positional and never reorder.
            key={index}
            style={segmentStyles[segment.kind]}
        >
            {segment.text}
        </PdfText>
    ));
}

function Line({ line }: { readonly line: LegacyNoticeLine }): ReactElement {
    return (
        <PdfText>
            <Segments line={line} />
        </PdfText>
    );
}

function LabelledLine({
    label,
    line,
}: {
    readonly label: string;
    readonly line: LegacyNoticeLine;
}): ReactElement {
    return (
        <PdfText>
            <PdfText style={styles.label}>{label} </PdfText>
            <Segments line={line} />
        </PdfText>
    );
}

function BlockLabel({ label }: { readonly label: string | null }) {
    return label === null ? null : (
        <PdfText minPresenceAhead={labelPresenceAhead} style={styles.label}>
            {label}
        </PdfText>
    );
}

function Field({
    block,
}: {
    readonly block: Extract<LegacyNoticePrintBlock, { kind: "field" }>;
}): ReactElement {
    if (block.inline && block.label !== null && block.lines.length === 1) {
        return (
            <View style={styles.block}>
                <LabelledLine label={block.label} line={block.lines[0] ?? []} />
            </View>
        );
    }

    return (
        <View style={styles.block}>
            <BlockLabel label={block.label} />
            {block.lines.map((line, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional and never reorder.
                <Line key={index} line={line} />
            ))}
        </View>
    );
}

// The preview's tables print as one group of labelled lines per row: a grid
// of wrapping cells is fragile in @react-pdf, and the values are what matters.
// A column without a header, such as a row number, heads its row in bold.
function Table({
    block,
}: {
    readonly block: Extract<LegacyNoticePrintBlock, { kind: "table" }>;
}): ReactElement {
    return (
        <View style={styles.block}>
            <BlockLabel label={block.label} />
            {block.rows.map((row, rowIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and never reorder.
                <View key={rowIndex} style={styles.tableRow}>
                    {row.map((cell, cellIndex) => {
                        const header = block.headers[cellIndex] ?? "";

                        return header === "" ? (
                            <PdfText
                                // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional and never reorder.
                                key={cellIndex}
                                style={styles.label}
                            >
                                <Segments line={cell} />
                            </PdfText>
                        ) : (
                            <LabelledLine
                                // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional and never reorder.
                                key={cellIndex}
                                label={
                                    header.endsWith(":") ? header : `${header}:`
                                }
                                line={cell}
                            />
                        );
                    })}
                </View>
            ))}
            {block.emptyText !== null && (
                <PdfText style={styles.empty}>{block.emptyText}</PdfText>
            )}
        </View>
    );
}

function Grid({
    block,
}: {
    readonly block: Extract<LegacyNoticePrintBlock, { kind: "grid" }>;
}): ReactElement {
    return (
        <View style={styles.block}>
            <BlockLabel label={block.label} />
            {block.cells.map((cell, index) => (
                <LabelledLine
                    // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional and may repeat a label.
                    key={index}
                    label={cell.label}
                    line={cell.value}
                />
            ))}
        </View>
    );
}

function Block({
    block,
}: {
    readonly block: LegacyNoticePrintBlock;
}): ReactElement {
    switch (block.kind) {
        case "field":
            return <Field block={block} />;
        case "heading":
            return (
                <PdfText
                    minPresenceAhead={labelPresenceAhead}
                    style={[styles.block, styles.label]}
                >
                    {block.label}
                </PdfText>
            );
        case "table":
            return <Table block={block} />;
        case "grid":
            return <Grid block={block} />;
    }
}

export function LegacyNoticeDocumentPdf({
    model,
}: {
    readonly model: LegacyNoticePrintModel;
}): ReactElement {
    return (
        <Document title={model.title}>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{model.title}</PdfText>
                {model.subtitles.map((subtitle) => (
                    <PdfText key={subtitle} style={styles.subtitle}>
                        {subtitle}
                    </PdfText>
                ))}
                {model.sections.map((section, sectionIndex) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: sections are positional and never reorder.
                    <View key={sectionIndex} style={styles.section}>
                        <PdfText
                            minPresenceAhead={labelPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {section.heading}
                        </PdfText>
                        {section.blocks.map((block, blockIndex) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: blocks are positional and never reorder.
                            <Block block={block} key={blockIndex} />
                        ))}
                    </View>
                ))}
                <PdfText
                    fixed
                    render={({ pageNumber, totalPages }) =>
                        `стр. ${pageNumber} от ${totalPages}`
                    }
                    style={styles.pageNumber}
                />
            </Page>
        </Document>
    );
}
