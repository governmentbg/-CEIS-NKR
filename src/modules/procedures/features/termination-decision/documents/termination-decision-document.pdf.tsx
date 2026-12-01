import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";

import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import { TerminationDecisionType } from "../domain/termination-decision-type";
import { getTerminationLegalBasisText } from "../domain/termination-legal-basis-text";
import {
    formatAppealText,
    formatApprovalActClause,
    formatContractEntryConditionText,
    formatNewProcedureOrderText,
    formatTerminationText,
    getFollowUpProcedureLegalBasis,
    getNewProcedureOpeningNoticeTypeText,
    getRepeatProcedureConditionText,
    getTerminationDecisionDocumentTitle,
    type TerminationChangeView,
    type TerminationDecisionDocumentViewModel,
    terminationDecisionDocumentText as text,
} from "./termination-decision-document-content";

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
        textAlign: "justify",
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
    subPoint: {
        flexDirection: "row",
        marginTop: 4,
        marginLeft: 22,
    },
    subPointNumber: {
        width: 26,
    },
    changesTitle: {
        marginTop: 6,
        marginBottom: 4,
        fontWeight: "bold",
    },
    tableRow: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: "#cccccc",
        borderBottomStyle: "solid",
    },
    tableHeaderRow: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: "#111111",
        borderBottomStyle: "solid",
        fontWeight: "bold",
    },
    tableRowNumberCell: {
        width: 60,
        paddingVertical: 4,
        paddingRight: 4,
    },
    tableCell: {
        flex: 1,
        paddingVertical: 4,
        paddingRight: 4,
    },
    signatureBlock: {
        marginTop: 40,
    },
    signatureLine: {
        marginBottom: 10,
    },
});

interface NumberedPoint {
    readonly number: number;
    readonly body: ReactNode;
}

function ChangesTable({
    title,
    sectionReferenceColumn,
    rowNumberPrefix,
    rows,
}: {
    readonly title: string;
    readonly sectionReferenceColumn: string;
    readonly rowNumberPrefix: string;
    readonly rows: readonly TerminationChangeView[];
}): ReactElement {
    const indexedRows = rows.map((row, index) => ({ row, index }));

    return (
        <View>
            <PdfText style={styles.changesTitle}>{title}</PdfText>
            <View style={styles.tableHeaderRow}>
                <PdfText style={styles.tableRowNumberCell}>
                    {text.changesColumns.rowNumber}
                </PdfText>
                <PdfText style={styles.tableCell}>
                    {sectionReferenceColumn}
                </PdfText>
                <PdfText style={styles.tableCell}>
                    {text.changesColumns.oldText}
                </PdfText>
                <PdfText style={styles.tableCell}>
                    {text.changesColumns.newText}
                </PdfText>
            </View>
            {indexedRows.map(({ row, index }) => (
                <View key={index} style={styles.tableRow} wrap={false}>
                    <PdfText style={styles.tableRowNumberCell}>
                        {rowNumberPrefix}
                        {index + 1}.
                    </PdfText>
                    <PdfText style={styles.tableCell}>
                        {row.sectionReference}
                    </PdfText>
                    <PdfText style={styles.tableCell}>{row.oldText}</PdfText>
                    <PdfText style={styles.tableCell}>{row.newText}</PdfText>
                </View>
            ))}
        </View>
    );
}

function buildNewProcedurePoints(
    viewModel: TerminationDecisionDocumentViewModel,
    nextNumber: () => number,
): NumberedPoint[] {
    const points: NumberedPoint[] = [
        {
            number: nextNumber(),
            body: (
                <PdfText>
                    {formatNewProcedureOrderText(
                        viewModel.newProcedureConcessionName ??
                            viewModel.concessionName,
                    )}
                </PdfText>
            ),
        },
    ];

    if (viewModel.newProcedureOpeningNoticeType) {
        points.push({
            number: nextNumber(),
            body: (
                <PdfText>
                    {text.newProcedureOpeningNoticeApprovalIntro}{" "}
                    {getNewProcedureOpeningNoticeTypeText(
                        viewModel.newProcedureOpeningNoticeType,
                    )}
                </PdfText>
            ),
        });
    }

    points.push({
        number: nextNumber(),
        body: <PdfText>{text.newProcedureDocumentationApproval}</PdfText>,
    });

    if (
        viewModel.hasContractEntryConditions &&
        viewModel.contractEntryConditions.length > 0
    ) {
        const indexedContractEntryConditions =
            viewModel.contractEntryConditions.map(
                (contractEntryCondition, index) => ({
                    contractEntryCondition,
                    index,
                }),
            );
        const conditionsNumber = nextNumber();
        points.push({
            number: conditionsNumber,
            body: (
                <View>
                    <PdfText>{text.contractEntryConditionsIntro}</PdfText>
                    {indexedContractEntryConditions.map(
                        ({ contractEntryCondition, index }) => (
                            <View
                                key={index}
                                style={styles.subPoint}
                                wrap={false}
                            >
                                <PdfText style={styles.subPointNumber}>
                                    {conditionsNumber}.{index + 1}.
                                </PdfText>
                                <PdfText style={styles.pointBody}>
                                    {formatContractEntryConditionText(
                                        contractEntryCondition,
                                    )}
                                </PdfText>
                            </View>
                        ),
                    )}
                </View>
            ),
        });
    }

    return points;
}

function buildRepeatProcedurePoints(
    viewModel: TerminationDecisionDocumentViewModel,
    nextNumber: () => number,
): NumberedPoint[] {
    const points: NumberedPoint[] = [
        {
            number: nextNumber(),
            body: <PdfText>{text.repeatProcedureOrder}</PdfText>,
        },
    ];

    if (viewModel.repeatProcedureConditionType) {
        points.push({
            number: nextNumber(),
            body: (
                <View>
                    <PdfText>{text.repeatProcedureConditionIntro}</PdfText>
                    <PdfText>
                        {getRepeatProcedureConditionText(
                            viewModel.repeatProcedureConditionType,
                        )}
                    </PdfText>
                </View>
            ),
        });
    }

    const hasApprovedChanges =
        viewModel.openingNoticeChanges.length > 0 ||
        viewModel.documentationChanges.length > 0;

    if (hasApprovedChanges) {
        const changesNumber = nextNumber();
        points.push({
            number: changesNumber,
            body: (
                <View>
                    <PdfText>{text.approvedChangesIntro}</PdfText>
                    {viewModel.openingNoticeChanges.length > 0 && (
                        <ChangesTable
                            rowNumberPrefix={`${changesNumber}.1.`}
                            rows={viewModel.openingNoticeChanges}
                            sectionReferenceColumn={
                                text.changesColumns.noticeSectionReference
                            }
                            title={text.openingNoticeChangesTitle}
                        />
                    )}
                    {viewModel.documentationChanges.length > 0 && (
                        <ChangesTable
                            rowNumberPrefix={`${changesNumber}.2.`}
                            rows={viewModel.documentationChanges}
                            sectionReferenceColumn={
                                text.changesColumns.documentSectionReference
                            }
                            title={text.documentationChangesTitle}
                        />
                    )}
                </View>
            ),
        });
    }

    return points;
}

function buildPoints(
    viewModel: TerminationDecisionDocumentViewModel,
): NumberedPoint[] {
    let counter = 0;
    const nextNumber = (): number => {
        counter += 1;
        return counter;
    };

    const points: NumberedPoint[] = [
        {
            number: nextNumber(),
            body: <PdfText>{formatTerminationText(viewModel)}</PdfText>,
        },
    ];

    if (
        viewModel.terminationDecisionType ===
        TerminationDecisionType.TerminateAndNewProcedure
    ) {
        points.push(...buildNewProcedurePoints(viewModel, nextNumber));
    }

    if (
        viewModel.terminationDecisionType ===
        TerminationDecisionType.TerminateAndRepeatProcedure
    ) {
        points.push(...buildRepeatProcedurePoints(viewModel, nextNumber));
    }

    for (const item of viewModel.additionalDispositiveItems) {
        points.push({ number: nextNumber(), body: <PdfText>{item}</PdfText> });
    }

    if (viewModel.motives) {
        points.push({
            number: nextNumber(),
            body: (
                <PdfText>
                    {text.motivesIntro} {viewModel.motives}
                </PdfText>
            ),
        });
    }

    return points;
}

// The bases the decision rests on, in the template's order: the chosen art. 117
// ground first, then the art. 118 ground the ordered follow-up procedure adds.
function buildLegalBasisClauses(
    viewModel: TerminationDecisionDocumentViewModel,
): string[] {
    const clauses: string[] = [];

    if (viewModel.terminationLegalBasis) {
        clauses.push(
            getTerminationLegalBasisText(viewModel.terminationLegalBasis),
        );
    }

    const followUpLegalBasis = getFollowUpProcedureLegalBasis(
        viewModel.terminationDecisionType,
    );
    if (followUpLegalBasis) {
        clauses.push(followUpLegalBasis);
    }

    return clauses;
}

// The comma-separated slots the template hangs off "както и във връзка с:" — any
// further legal basis, the act that approved the draft, and the circumstances
// that led to the termination.
function buildConnectionClauses(
    viewModel: TerminationDecisionDocumentViewModel,
): string[] {
    const clauses: string[] = [];

    if (viewModel.additionalLegalBasis) {
        clauses.push(viewModel.additionalLegalBasis);
    }

    if (viewModel.approvalAct) {
        clauses.push(formatApprovalActClause(viewModel.approvalAct));
    }

    if (viewModel.factualCircumstances) {
        clauses.push(viewModel.factualCircumstances);
    }

    return clauses;
}

export function TerminationDecisionDocumentPdf({
    viewModel,
}: {
    readonly viewModel: TerminationDecisionDocumentViewModel;
}): ReactElement {
    const points = buildPoints(viewModel);
    const legalBasisClauses = buildLegalBasisClauses(viewModel);
    const connectionClauses = buildConnectionClauses(viewModel);

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>
                    {getTerminationDecisionDocumentTitle(
                        viewModel.terminationDecisionType,
                    )}
                </PdfText>
                <PdfText style={styles.numberLine}>
                    {text.numberAndDatePlaceholder}
                </PdfText>

                {legalBasisClauses.map((clause, index) => {
                    const isFirst = index === 0;
                    const isLast = index === legalBasisClauses.length - 1;

                    return (
                        <PdfText
                            key={clause}
                            style={
                                isFirst
                                    ? styles.paragraph
                                    : styles.legalBasisClause
                            }
                        >
                            {isFirst ? `${text.legalBasisIntro} ` : ""}
                            {clause}
                            {isLast && connectionClauses.length > 0
                                ? `, ${text.additionalLegalBasisIntro}`
                                : ""}
                        </PdfText>
                    );
                })}

                {connectionClauses.map((clause, index) => (
                    <PdfText key={clause} style={styles.paragraph}>
                        {clause}
                        {index < connectionClauses.length - 1 ? "," : ""}
                    </PdfText>
                ))}

                {points.map((point) => (
                    <View key={point.number} style={styles.point}>
                        <PdfText style={styles.pointNumber}>
                            {point.number}.
                        </PdfText>
                        <View style={styles.pointBody}>{point.body}</View>
                    </View>
                ))}

                <PdfText style={styles.paragraph}>{text.notification}</PdfText>
                <PdfText style={styles.paragraph}>
                    {formatAppealText(viewModel.terminationDecisionType)}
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
