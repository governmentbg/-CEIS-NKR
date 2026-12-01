import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { formatDate } from "@/building-blocks/application/format";
import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import type {
    PublicationFormPrintRow,
    PublicationFormPrintSection,
} from "@/building-blocks/publication-forms-shared";
import {
    type CorrigendumNoticeChangeRow,
    type CorrigendumNoticeDocumentationChangeRow,
    formatPublicationReference,
    type ProcedureCorrigendumNoticeViewModel,
    procedureCorrigendumNoticeText as text,
} from "./procedure-corrigendum-notice-content";

const emptyValue = "—";

const styles = StyleSheet.create({
    page: {
        fontFamily: pdfSerifFontFamily,
        fontSize: 10,
        paddingTop: 48,
        paddingBottom: 56,
        paddingHorizontal: 56,
        color: "#111111",
    },
    // The line height sits on this body rather than on the page: a fixed
    // render-prop footer that inherits one is silently not drawn.
    body: {
        fontSize: 10,
        lineHeight: 1.4,
    },
    title: {
        fontSize: 13,
        fontWeight: "bold",
        textAlign: "center",
    },
    subtitle: {
        textAlign: "center",
        marginTop: 4,
        marginBottom: 16,
    },
    section: {
        marginTop: 12,
    },
    sectionHeading: {
        fontSize: 11,
        fontWeight: "bold",
        marginBottom: 6,
    },
    point: {
        marginBottom: 6,
    },
    pointLabel: {
        fontWeight: "bold",
    },
    printSection: {
        marginLeft: 12,
        marginBottom: 4,
    },
    printHeading: {
        fontWeight: "bold",
        marginBottom: 2,
    },
    row: {
        marginBottom: 4,
    },
    rowLabel: {
        color: "#444444",
    },
    table: {
        marginTop: 4,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderColor: "#111111",
    },
    tableRow: {
        flexDirection: "row",
    },
    tableCell: {
        paddingVertical: 4,
        paddingHorizontal: 5,
        borderRightWidth: 1,
        borderBottomWidth: 1,
        borderColor: "#111111",
    },
    tableHeaderCell: {
        fontWeight: "bold",
    },
    rowNumberColumn: {
        width: 44,
    },
    referenceColumn: {
        flex: 3,
    },
    valueColumn: {
        flex: 4,
    },
    spannedValueColumn: {
        flex: 8,
    },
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

type ColumnStyle = (typeof styles)[keyof typeof styles];

const rowLabelPresenceAhead = 28;
const sectionHeadingPresenceAhead = 72;

// react-pdf draws an unbreakable row taller than the page past its bottom edge
// instead of splitting it, so only a row estimated well under a page (about 50
// lines) is kept together. The widths per line are deliberately narrow, so the
// estimate errs towards letting a row split.
const maxUnbrokenRowLines = 20;
const printRowCharactersPerLine = 70;
const tableCellCharactersPerLine = 20;

function estimateLineCount(text: string, charactersPerLine: number): number {
    return text
        .split("\n")
        .reduce(
            (lines, paragraph) =>
                lines +
                Math.max(1, Math.ceil(paragraph.length / charactersPerLine)),
            0,
        );
}

function printRowFitsUnbroken(row: PublicationFormPrintRow): boolean {
    return (
        (row.label === null
            ? 0
            : estimateLineCount(row.label, printRowCharactersPerLine)) +
            estimateLineCount(row.value, printRowCharactersPerLine) <=
        maxUnbrokenRowLines
    );
}

function tableRowFitsUnbroken(cells: readonly string[]): boolean {
    return cells.every(
        (cell) =>
            estimateLineCount(cell, tableCellCharactersPerLine) <=
            maxUnbrokenRowLines,
    );
}

function TableCell({
    columnStyle,
    isHeader = false,
    children,
}: {
    readonly columnStyle: ColumnStyle;
    readonly isHeader?: boolean;
    readonly children: string;
}): ReactElement {
    return (
        <View style={[styles.tableCell, columnStyle]}>
            <PdfText style={isHeader ? styles.tableHeaderCell : undefined}>
                {children === "" ? emptyValue : children}
            </PdfText>
        </View>
    );
}

function PrintRows({
    rows,
}: {
    readonly rows: readonly PublicationFormPrintRow[];
}): ReactElement {
    return (
        <>
            {rows.map((row) => (
                <View
                    key={`${row.nodeId}-${row.label ?? ""}`}
                    style={styles.row}
                    wrap={!printRowFitsUnbroken(row)}
                >
                    {row.label !== null && (
                        <PdfText style={styles.rowLabel}>{row.label}</PdfText>
                    )}
                    <PdfText>{row.value}</PdfText>
                </View>
            ))}
        </>
    );
}

function PrintSection({
    section,
    showHeading,
}: {
    readonly section: PublicationFormPrintSection;
    readonly showHeading: boolean;
}): ReactElement {
    return (
        <View style={styles.printSection}>
            {showHeading && (
                <PdfText style={styles.printHeading}>{section.heading}</PdfText>
            )}
            <PrintRows rows={section.rows} />
            {section.sections.map((child) => (
                <PrintSection key={child.heading} section={child} showHeading />
            ))}
        </View>
    );
}

function PrintSections({
    sections,
    showHeadings,
}: {
    readonly sections: readonly PublicationFormPrintSection[];
    readonly showHeadings: boolean;
}): ReactElement {
    if (sections.length === 0) {
        return <PdfText style={styles.printSection}>{emptyValue}</PdfText>;
    }

    return (
        <>
            {sections.map((section) => (
                <PrintSection
                    key={section.heading}
                    section={section}
                    showHeading={showHeadings}
                />
            ))}
        </>
    );
}

function Point({
    label,
    children,
}: {
    readonly label: string;
    readonly children: ReactElement;
}): ReactElement {
    return (
        <View style={styles.point}>
            <PdfText
                minPresenceAhead={rowLabelPresenceAhead}
                style={styles.pointLabel}
            >
                {label}
            </PdfText>
            {children}
        </View>
    );
}

function NoticeChangesTable({
    rows,
}: {
    readonly rows: readonly CorrigendumNoticeChangeRow[];
}): ReactElement {
    return (
        <View style={styles.table}>
            <View style={styles.tableRow} wrap={false}>
                <TableCell columnStyle={styles.rowNumberColumn} isHeader>
                    {text.changesColumns.rowNumber}
                </TableCell>
                <TableCell columnStyle={styles.referenceColumn} isHeader>
                    {text.changesColumns.reference}
                </TableCell>
                <TableCell columnStyle={styles.valueColumn} isHeader>
                    {text.changesColumns.oldValue}
                </TableCell>
                <TableCell columnStyle={styles.valueColumn} isHeader>
                    {text.changesColumns.newValue}
                </TableCell>
            </View>
            {rows.map((row) => (
                <View
                    key={row.number}
                    style={styles.tableRow}
                    wrap={
                        !tableRowFitsUnbroken([
                            row.reference,
                            row.oldValue,
                            row.newValue,
                        ])
                    }
                >
                    <TableCell columnStyle={styles.rowNumberColumn}>
                        {row.number}
                    </TableCell>
                    <TableCell columnStyle={styles.referenceColumn}>
                        {row.reference}
                    </TableCell>
                    <ChangeValueCells row={row} />
                </View>
            ))}
        </View>
    );
}

function ChangeValueCells({
    row,
}: {
    readonly row: CorrigendumNoticeChangeRow;
}): ReactElement {
    if (row.spansValueColumns) {
        return (
            <TableCell columnStyle={styles.spannedValueColumn}>
                {row.oldValue}
            </TableCell>
        );
    }

    return (
        <>
            <TableCell columnStyle={styles.valueColumn}>
                {row.oldValue}
            </TableCell>
            <TableCell columnStyle={styles.valueColumn}>
                {row.newValue}
            </TableCell>
        </>
    );
}

function DocumentationChangesTable({
    rows,
}: {
    readonly rows: readonly CorrigendumNoticeDocumentationChangeRow[];
}): ReactElement {
    return (
        <View style={styles.table}>
            <View style={styles.tableRow} wrap={false}>
                <TableCell columnStyle={styles.rowNumberColumn} isHeader>
                    {text.documentationChangesColumns.rowNumber}
                </TableCell>
                <TableCell columnStyle={styles.referenceColumn} isHeader>
                    {text.documentationChangesColumns.documentSectionReference}
                </TableCell>
                <TableCell columnStyle={styles.valueColumn} isHeader>
                    {text.documentationChangesColumns.oldText}
                </TableCell>
                <TableCell columnStyle={styles.valueColumn} isHeader>
                    {text.documentationChangesColumns.newText}
                </TableCell>
            </View>
            {rows.map((row, index) => (
                <View
                    key={`${row.documentSectionReference}-${row.oldText}-${row.newText}`}
                    style={styles.tableRow}
                    wrap={
                        !tableRowFitsUnbroken([
                            row.documentSectionReference,
                            row.oldText,
                            row.newText,
                        ])
                    }
                >
                    <TableCell columnStyle={styles.rowNumberColumn}>
                        {`${index + 1}.`}
                    </TableCell>
                    <TableCell columnStyle={styles.referenceColumn}>
                        {row.documentSectionReference}
                    </TableCell>
                    <TableCell columnStyle={styles.valueColumn}>
                        {row.oldText}
                    </TableCell>
                    <TableCell columnStyle={styles.valueColumn}>
                        {row.newText}
                    </TableCell>
                </View>
            ))}
        </View>
    );
}

function PreviousCorrigenda({
    viewModel,
}: {
    readonly viewModel: ProcedureCorrigendumNoticeViewModel;
}): ReactElement {
    if (viewModel.previousCorrigenda.length === 0) {
        return <PdfText>{text.procedure.none}</PdfText>;
    }

    return (
        <>
            {viewModel.previousCorrigenda.map((corrigendum, index) => (
                <PdfText key={corrigendum.publishedAt.toISOString()}>
                    {`${index + 1}. ${formatPublicationReference(corrigendum, formatDate)}`}
                </PdfText>
            ))}
        </>
    );
}

export function ProcedureCorrigendumNoticePdf({
    viewModel,
}: {
    readonly viewModel: ProcedureCorrigendumNoticeViewModel;
}): ReactElement {
    const openingNotice =
        viewModel.openingNotice === null
            ? emptyValue
            : formatPublicationReference(viewModel.openingNotice, formatDate);

    return (
        <Document title={text.title}>
            <Page size="A4" style={styles.page}>
                <View style={styles.body}>
                    <PdfText style={styles.title}>{text.title}</PdfText>
                    <PdfText style={styles.subtitle}>{text.subtitle}</PdfText>

                    <View style={styles.section}>
                        <PdfText
                            minPresenceAhead={sectionHeadingPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {text.sections.concedent}
                        </PdfText>
                        <PrintSections
                            sections={viewModel.concedentSections}
                            showHeadings
                        />
                    </View>

                    <View style={styles.section}>
                        <PdfText
                            minPresenceAhead={sectionHeadingPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {text.sections.concession}
                        </PdfText>
                        <Point label={text.concession.name}>
                            <PrintSections
                                sections={viewModel.concessionName}
                                showHeadings={false}
                            />
                        </Point>
                        <Point label={text.concession.subjectAndObject}>
                            <PrintSections
                                sections={viewModel.concessionSubjectAndObject}
                                showHeadings
                            />
                        </Point>
                        <Point label={text.concession.estimatedValue}>
                            <PrintSections
                                sections={viewModel.concessionEstimatedValue}
                                showHeadings={false}
                            />
                        </Point>
                    </View>

                    <View style={styles.section}>
                        <PdfText
                            minPresenceAhead={sectionHeadingPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {text.sections.procedure}
                        </PdfText>
                        <Point label={text.procedure.procedureType}>
                            <PdfText>
                                {viewModel.procedureTypeLabel ?? emptyValue}
                            </PdfText>
                        </Point>
                        <Point label={text.procedure.openingNotice}>
                            <PdfText>{openingNotice}</PdfText>
                        </Point>
                        <Point label={text.procedure.previousCorrigenda}>
                            <PreviousCorrigenda viewModel={viewModel} />
                        </Point>
                        <Point label={text.procedure.registryFile}>
                            <PdfText>
                                {viewModel.registryFileNumber ?? emptyValue}
                            </PdfText>
                        </Point>
                    </View>

                    <View style={styles.section}>
                        <PdfText
                            minPresenceAhead={sectionHeadingPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {text.sections.noticeChanges}
                        </PdfText>
                        <NoticeChangesTable rows={viewModel.noticeChanges} />
                    </View>

                    {viewModel.documentationChanges !== null && (
                        <View style={styles.section}>
                            <PdfText
                                minPresenceAhead={sectionHeadingPresenceAhead}
                                style={styles.sectionHeading}
                            >
                                {text.sections.documentationChanges}
                            </PdfText>
                            <DocumentationChangesTable
                                rows={viewModel.documentationChanges}
                            />
                        </View>
                    )}

                    <View style={styles.section}>
                        <PdfText
                            minPresenceAhead={sectionHeadingPresenceAhead}
                            style={styles.sectionHeading}
                        >
                            {text.sections.review}
                        </PdfText>
                        <Point label={text.review.body}>
                            {viewModel.reviewBodyRows.length === 0 ? (
                                <PdfText>{text.review.bodyName}</PdfText>
                            ) : (
                                <PrintRows rows={viewModel.reviewBodyRows} />
                            )}
                        </Point>
                        <Point label={text.review.office}>
                            {viewModel.reviewInformationOfficeRows.length ===
                            0 ? (
                                <PdfText>{emptyValue}</PdfText>
                            ) : (
                                <PrintRows
                                    rows={viewModel.reviewInformationOfficeRows}
                                />
                            )}
                        </Point>
                        <Point label={text.review.deadline}>
                            <PdfText>{text.review.deadlineText}</PdfText>
                        </Point>
                    </View>
                </View>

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
