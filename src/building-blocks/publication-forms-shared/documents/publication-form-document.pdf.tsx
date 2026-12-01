import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { PdfText, pdfSerifFontFamily } from "../../pdf";
import type {
    PublicationFormPrintModel,
    PublicationFormPrintSection,
} from "./publication-form-print-model";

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
        fontSize: 13,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 20,
    },
    section: {
        marginTop: 12,
    },
    rootHeading: {
        fontSize: 11,
        fontWeight: "bold",
        marginBottom: 6,
    },
    nestedHeading: {
        fontWeight: "bold",
        marginBottom: 4,
    },
    row: {
        marginBottom: 6,
    },
    label: {
        color: "#444444",
    },
    value: {
        marginTop: 1,
    },
    // The height is explicit on purpose: @react-pdf lays an absolutely
    // positioned node with an automatic height out against the "rest of the
    // document" page, whose height is the whole remaining content, and the
    // bogus height it measures compounds on every pagination pass. Past ~10
    // pages the resulting coordinate is one pdfkit refuses to write
    // ("unsupported number"), and before that the page number is simply drawn
    // off the page.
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

const indentPerLevel = 12;
const maxIndentLevel = 3;
const rowLabelPresenceAhead = 28;

function PrintSection({
    section,
    level,
}: {
    readonly section: PublicationFormPrintSection;
    readonly level: number;
}): ReactElement {
    return (
        <View
            style={[
                styles.section,
                {
                    marginLeft:
                        Math.min(level, maxIndentLevel) * indentPerLevel,
                },
            ]}
        >
            <PdfText
                style={level === 0 ? styles.rootHeading : styles.nestedHeading}
            >
                {section.heading}
            </PdfText>
            {section.rows.map((row) => (
                <View key={row.nodeId} style={styles.row}>
                    {/* A label stranded at a page break from the value it names
                        reads as a different field's value. The pair is held
                        together by requiring room for the label plus the first
                        lines of its value rather than by `wrap={false}`, which
                        silently drops whatever of a row does not fit on one
                        page. */}
                    {row.label !== null && (
                        <PdfText
                            minPresenceAhead={rowLabelPresenceAhead}
                            style={styles.label}
                        >
                            {row.label}
                        </PdfText>
                    )}
                    <PdfText style={styles.value}>{row.value}</PdfText>
                </View>
            ))}
            {section.sections.map((child) => (
                <PrintSection
                    key={child.heading}
                    level={level + 1}
                    section={child}
                />
            ))}
        </View>
    );
}

export function PublicationFormDocumentPdf({
    model,
}: {
    readonly model: PublicationFormPrintModel;
}): ReactElement {
    return (
        <Document title={model.title}>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{model.title}</PdfText>
                {model.sections.map((section) => (
                    <PrintSection
                        key={section.heading}
                        level={0}
                        section={section}
                    />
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
