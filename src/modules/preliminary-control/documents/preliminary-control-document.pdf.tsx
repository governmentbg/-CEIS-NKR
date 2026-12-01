import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import {
    PdfText,
    pdfSerifFontFamily,
    RichTextPdf,
} from "@/building-blocks/pdf";

const centimetre = 72 / 2.54;

// The line height sits on the body, not the page: the page-number footer would
// inherit a page-level one, and @react-pdf then silently drops the footer. A
// unitless line height resolves against the font size of the node that sets
// it, so the body repeats the 12 pt size.
const styles = StyleSheet.create({
    page: {
        fontFamily: pdfSerifFontFamily,
        fontSize: 12,
        color: "#111111",
        paddingTop: 2 * centimetre,
        paddingRight: 2 * centimetre,
        paddingBottom: 2 * centimetre,
        paddingLeft: 2.5 * centimetre,
    },
    body: {
        fontSize: 12,
        lineHeight: 1.4,
    },
    footer: {
        position: "absolute",
        bottom: centimetre,
        left: 2.5 * centimetre,
        right: 2 * centimetre,
        height: 14,
        fontSize: 10,
        textAlign: "center",
    },
});

// The administrator writes the whole document, heading included, as they would
// in Word, so nothing is printed besides the body and the page numbers.
export function PreliminaryControlDocumentPdf({
    htmlContent,
    formatPageFooter,
}: {
    readonly htmlContent: string;
    readonly formatPageFooter: (page: {
        readonly pageNumber: number;
        readonly totalPages: number;
    }) => string;
}): ReactElement {
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.body}>
                    <RichTextPdf html={htmlContent} />
                </View>
                <PdfText
                    fixed
                    render={({ pageNumber, totalPages }) =>
                        formatPageFooter({ pageNumber, totalPages })
                    }
                    style={styles.footer}
                />
            </Page>
        </Document>
    );
}
