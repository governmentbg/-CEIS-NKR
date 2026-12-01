import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";

import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import { AmendmentDecision } from "../domain/amendment-decision";
import {
    type AmendmentDecisionDocumentViewModel,
    formatCorrectionNoticeApproval,
    formatNotificationText,
    getLegalBasisConcedentClause,
    getLegalBasisCorrectionText,
    amendmentDecisionDocumentText as text,
} from "./amendment-decision-document-content";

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
    numberLine: {
        textAlign: "center",
        marginTop: 6,
        marginBottom: 18,
    },
    paragraph: {
        marginBottom: 8,
        textAlign: "justify",
    },
    legalBasisClause: {
        marginBottom: 8,
        marginLeft: 18,
    },
    point: {
        flexDirection: "row",
        marginBottom: 8,
    },
    pointNumber: {
        width: 22,
    },
    pointBody: {
        flex: 1,
        textAlign: "justify",
    },
    table: {
        marginTop: 6,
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
        width: 40,
    },
    documentSectionReferenceColumn: {
        flex: 3,
    },
    textColumn: {
        flex: 4,
    },
    signatureBlock: {
        marginTop: 40,
    },
    signatureLine: {
        marginBottom: 10,
    },
});

type TableColumnStyle = (typeof styles)[keyof typeof styles];

interface NumberedPoint {
    readonly number: number;
    readonly body: ReactNode;
    // Short prose points are kept whole; the documentation-changes point carries
    // a table that can outgrow a page, so it is allowed to break between rows.
    readonly isBreakable?: boolean;
}

function TableCell({
    columnStyle,
    isHeader = false,
    children,
}: {
    readonly columnStyle: TableColumnStyle;
    readonly isHeader?: boolean;
    readonly children: string;
}): ReactElement {
    return (
        <View style={[styles.tableCell, columnStyle]}>
            <PdfText style={isHeader ? styles.tableHeaderCell : undefined}>
                {children}
            </PdfText>
        </View>
    );
}

function DocumentationChangesTable({
    documentationChanges,
}: {
    readonly documentationChanges: AmendmentDecisionDocumentViewModel["documentationChanges"];
}): ReactElement {
    return (
        <View style={styles.table}>
            <View style={styles.tableRow} wrap={false}>
                <TableCell columnStyle={styles.rowNumberColumn} isHeader>
                    {text.documentationChangesColumns.rowNumber}
                </TableCell>
                <TableCell
                    columnStyle={styles.documentSectionReferenceColumn}
                    isHeader
                >
                    {text.documentationChangesColumns.documentSectionReference}
                </TableCell>
                <TableCell columnStyle={styles.textColumn} isHeader>
                    {text.documentationChangesColumns.oldText}
                </TableCell>
                <TableCell columnStyle={styles.textColumn} isHeader>
                    {text.documentationChangesColumns.newText}
                </TableCell>
            </View>
            {documentationChanges.map((change, index) => (
                <View
                    key={`${change.documentSectionReference}-${change.oldText}-${change.newText}`}
                    style={styles.tableRow}
                    wrap={false}
                >
                    <TableCell columnStyle={styles.rowNumberColumn}>
                        {`${index + 1}.`}
                    </TableCell>
                    <TableCell
                        columnStyle={styles.documentSectionReferenceColumn}
                    >
                        {change.documentSectionReference}
                    </TableCell>
                    <TableCell columnStyle={styles.textColumn}>
                        {change.oldText}
                    </TableCell>
                    <TableCell columnStyle={styles.textColumn}>
                        {change.newText}
                    </TableCell>
                </View>
            ))}
        </View>
    );
}

function buildPoints(
    viewModel: AmendmentDecisionDocumentViewModel,
): NumberedPoint[] {
    const points: NumberedPoint[] = [];
    let counter = 0;
    const nextNumber = (): number => {
        counter += 1;
        return counter;
    };

    points.push({
        number: nextNumber(),
        body: (
            <PdfText>
                {formatCorrectionNoticeApproval(viewModel.concessionName)}
            </PdfText>
        ),
    });

    if (viewModel.hasDocumentationChanges) {
        points.push({
            number: nextNumber(),
            isBreakable: true,
            body: (
                <View>
                    <PdfText>{text.documentationChangesIntro}</PdfText>
                    <DocumentationChangesTable
                        documentationChanges={viewModel.documentationChanges}
                    />
                </View>
            ),
        });
    }

    for (const item of viewModel.additionalDispositiveItems) {
        points.push({
            number: nextNumber(),
            body: <PdfText>{item}</PdfText>,
        });
    }

    points.push({
        number: nextNumber(),
        body: (
            <PdfText>
                {formatNotificationText({
                    procedureOfficialId: viewModel.procedureOfficialId,
                    hasDocumentationChanges: viewModel.hasDocumentationChanges,
                })}
            </PdfText>
        ),
    });

    return points;
}

export function AmendmentDecisionDocumentPdf({
    viewModel,
}: {
    readonly viewModel: AmendmentDecisionDocumentViewModel;
}): ReactElement {
    const points = buildPoints(viewModel);

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{text.title}</PdfText>
                <PdfText style={styles.numberLine}>
                    {text.numberAndDatePlaceholder}
                </PdfText>

                <PdfText style={styles.paragraph}>
                    {AmendmentDecision.legalBasisBase}
                </PdfText>
                {viewModel.legalBasisCorrection.map((legalBasis) => (
                    <PdfText key={legalBasis} style={styles.legalBasisClause}>
                        {getLegalBasisCorrectionText(legalBasis)}
                    </PdfText>
                ))}

                <PdfText style={styles.paragraph}>
                    {text.concedentLegalBasisIntro}
                </PdfText>
                <PdfText style={styles.legalBasisClause}>
                    {getLegalBasisConcedentClause({
                        concedentType: viewModel.concedentType,
                        isJointProcedure: viewModel.isJointProcedure,
                    })}
                </PdfText>

                {viewModel.additionalLegalBasis ? (
                    <>
                        <PdfText style={styles.paragraph}>
                            {text.additionalLegalBasisIntro}
                        </PdfText>
                        <PdfText style={styles.legalBasisClause}>
                            {viewModel.additionalLegalBasis}
                        </PdfText>
                    </>
                ) : null}

                {viewModel.factualCircumstances ? (
                    <PdfText style={styles.paragraph}>
                        {viewModel.factualCircumstances}
                    </PdfText>
                ) : null}

                {points.map((point) => (
                    <View
                        key={point.number}
                        style={styles.point}
                        wrap={point.isBreakable ?? false}
                    >
                        <PdfText style={styles.pointNumber}>
                            {point.number}.
                        </PdfText>
                        <View style={styles.pointBody}>{point.body}</View>
                    </View>
                ))}

                <PdfText style={styles.paragraph}>
                    {AmendmentDecision.appealText}
                </PdfText>

                <View style={styles.signatureBlock} wrap={false}>
                    <PdfText style={styles.signatureLine}>
                        {text.concedentLabel} {viewModel.concedentName}
                    </PdfText>
                    <PdfText style={styles.signatureLine}>
                        {text.signatoryLabel} {viewModel.signatoryName ?? ""}
                    </PdfText>
                    <PdfText style={styles.signatureLine}>
                        {text.signatureLabel}
                    </PdfText>
                </View>
            </Page>
        </Document>
    );
}
