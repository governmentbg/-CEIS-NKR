import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import type {
    ClosingReportBlock,
    ClosingReportDocumentModel,
} from "./procedure-batch-closing-report-document-content";

const levelIndent = 16;

const styles = StyleSheet.create({
    page: {
        fontFamily: pdfSerifFontFamily,
        fontSize: 11,
        lineHeight: 1.4,
        paddingTop: 48,
        paddingBottom: 56,
        paddingHorizontal: 56,
        color: "#111111",
    },
    title: {
        fontSize: 13,
        fontWeight: "bold",
        textAlign: "center",
    },
    titleBlock: {
        marginBottom: 18,
    },
    sectionTitle: {
        fontWeight: "bold",
        marginTop: 12,
        marginBottom: 6,
    },
    block: {
        flexDirection: "row",
        marginBottom: 4,
    },
    number: {
        minWidth: 44,
        paddingRight: 4,
    },
    body: {
        flex: 1,
        textAlign: "justify",
    },
    label: {
        fontWeight: "bold",
    },
    pageNumber: {
        position: "absolute",
        bottom: 24,
        right: 56,
        fontSize: 9,
    },
});

function BlockBody({
    block,
}: {
    readonly block: ClosingReportBlock;
}): ReactElement {
    if (block.label === "") {
        return <PdfText style={styles.body}>{block.value ?? ""}</PdfText>;
    }

    return (
        <PdfText style={styles.body}>
            {block.value === null ? (
                block.label
            ) : (
                <>
                    {block.label.endsWith(":")
                        ? `${block.label} `
                        : `${block.label}: `}
                    <PdfText style={styles.label}>{block.value}</PdfText>
                </>
            )}
        </PdfText>
    );
}

export function ProcedureBatchClosingReportDocumentPdf({
    model,
}: {
    readonly model: ClosingReportDocumentModel;
}): ReactElement {
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.titleBlock}>
                    {model.titleLines.map((titleLine) => (
                        <PdfText key={titleLine} style={styles.title}>
                            {titleLine}
                        </PdfText>
                    ))}
                </View>

                {model.sections.map((section) => (
                    <View key={section.title}>
                        <PdfText
                            minPresenceAhead={40}
                            style={styles.sectionTitle}
                        >
                            {section.title}
                        </PdfText>
                        {section.blocks.map((block, index) => (
                            <View
                                // biome-ignore lint/suspicious/noArrayIndexKey: blocks are positional and never reorder.
                                key={index}
                                style={[
                                    styles.block,
                                    { paddingLeft: block.level * levelIndent },
                                ]}
                            >
                                {block.number === null ? null : (
                                    <PdfText style={styles.number}>
                                        {block.number}
                                    </PdfText>
                                )}
                                <BlockBody block={block} />
                            </View>
                        ))}
                    </View>
                ))}

                <PdfText
                    fixed
                    render={({ pageNumber, totalPages }) =>
                        `${pageNumber} / ${totalPages}`
                    }
                    style={styles.pageNumber}
                />
            </Page>
        </Document>
    );
}
