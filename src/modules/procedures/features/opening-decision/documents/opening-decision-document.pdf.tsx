import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";

import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import { OpeningDecisionDocumentType } from "../domain/opening-decision-document-type";
import {
    formatApprovalActClause,
    getAnnouncementTypeText,
    getLegalBasisConcedentClause,
    type OpeningDecisionDocumentViewModel,
    openingDecisionDocumentText as text,
} from "./opening-decision-document-content";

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
    subPoint: {
        flexDirection: "row",
        marginTop: 4,
        marginLeft: 22,
    },
    subPointNumber: {
        width: 26,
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

function buildPoints(
    viewModel: OpeningDecisionDocumentViewModel,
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
                Откривам процедура за определяне на концесионер за концесия „
                {viewModel.concessionName}“.
            </PdfText>
        ),
    });

    if (viewModel.announcementType) {
        points.push({
            number: nextNumber(),
            body: (
                <PdfText>
                    Одобрявам обявление за откриване на процедурата във формата
                    на: {getAnnouncementTypeText(viewModel.announcementType)}.
                </PdfText>
            ),
        });
    }

    points.push({
        number: nextNumber(),
        body: <PdfText>{text.approvesDocumentation}</PdfText>,
    });

    if (viewModel.hasEntryConditions && viewModel.entryConditions.length > 0) {
        const entryConditionsNumber = nextNumber();
        points.push({
            number: entryConditionsNumber,
            body: (
                <View>
                    <PdfText>{text.entryConditionsIntro}</PdfText>
                    {viewModel.entryConditions.map((condition, index) => (
                        <View
                            key={`${condition.conditionText}-${condition.term}`}
                            style={styles.subPoint}
                            wrap={false}
                        >
                            <PdfText style={styles.subPointNumber}>
                                {entryConditionsNumber}.{index + 1}.
                            </PdfText>
                            <PdfText style={styles.pointBody}>
                                {condition.conditionText} в срок{" "}
                                {condition.term}.
                            </PdfText>
                        </View>
                    ))}
                </View>
            ),
        });
    }

    for (const clause of viewModel.additionalOperativeClauses) {
        points.push({
            number: nextNumber(),
            body: <PdfText>{clause}</PdfText>,
        });
    }

    points.push({
        number: nextNumber(),
        body: (
            <View>
                <PdfText>{text.appeal}</PdfText>
                <PdfText>{text.appealAdditionalInformation}</PdfText>
            </View>
        ),
    });

    return points;
}

export function OpeningDecisionDocumentPdf({
    viewModel,
}: {
    readonly viewModel: OpeningDecisionDocumentViewModel;
}): ReactElement {
    const points = buildPoints(viewModel);
    const showSignatureBlock =
        viewModel.documentType ===
        OpeningDecisionDocumentType.ConcedentSignature;

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{text.title}</PdfText>
                <PdfText style={styles.numberLine}>
                    {text.numberAndDatePlaceholder}
                </PdfText>

                <PdfText style={styles.paragraph}>
                    {text.legalBasisIntro}
                </PdfText>
                <PdfText style={styles.legalBasisClause}>
                    {getLegalBasisConcedentClause({
                        concedentType: viewModel.concedentType,
                        isJointProcedure: viewModel.isJointProcedure,
                    })}
                </PdfText>

                {viewModel.additionalLegalBasis ? (
                    <PdfText style={styles.paragraph}>
                        {text.additionalLegalBasisIntro}{" "}
                        {viewModel.additionalLegalBasis}
                    </PdfText>
                ) : null}

                {viewModel.approvalAct ? (
                    <PdfText style={styles.paragraph}>
                        {formatApprovalActClause(viewModel.approvalAct)}
                    </PdfText>
                ) : null}

                <PdfText style={styles.paragraph}>{text.motives}</PdfText>

                {points.map((point) => (
                    <View key={point.number} style={styles.point} wrap={false}>
                        <PdfText style={styles.pointNumber}>
                            {point.number}.
                        </PdfText>
                        <View style={styles.pointBody}>{point.body}</View>
                    </View>
                ))}

                {showSignatureBlock ? (
                    <View style={styles.signatureBlock} wrap={false}>
                        <PdfText style={styles.signatureLine}>
                            {text.concedentLabel} {viewModel.concedentName}
                        </PdfText>
                        <PdfText style={styles.signatureLine}>
                            {text.signatoryLabel}{" "}
                            {viewModel.signatoryName ?? ""}
                        </PdfText>
                        <PdfText style={styles.signatureLine}>
                            {text.signatureLabel}
                        </PdfText>
                    </View>
                ) : null}
            </Page>
        </Document>
    );
}
