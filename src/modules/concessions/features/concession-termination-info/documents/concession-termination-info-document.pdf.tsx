import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import {
    type ConcessionTerminationInfoDocumentViewModel,
    concessionTerminationInfoDocumentText as text,
} from "./concession-termination-info-document-content";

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
    reference: {
        textAlign: "center",
        marginTop: 4,
        marginBottom: 18,
    },
    sectionTitle: {
        fontWeight: "bold",
        marginTop: 8,
        marginBottom: 4,
    },
    item: {
        marginBottom: 6,
        marginLeft: 18,
        textAlign: "justify",
    },
    label: {
        fontWeight: "bold",
    },
    inlineValue: {
        fontWeight: "normal",
    },
    signatureBlock: {
        marginTop: 40,
    },
    signatureLine: {
        marginBottom: 10,
    },
});

function Item({
    label,
    value,
}: {
    readonly label: string;
    readonly value: string;
}): ReactElement {
    return (
        <PdfText style={styles.item}>
            <PdfText style={styles.label}>{label}</PdfText> {value}
        </PdfText>
    );
}

function ContractSection({
    viewModel,
}: {
    readonly viewModel: ConcessionTerminationInfoDocumentViewModel;
}): ReactElement {
    return (
        <View>
            <Item
                label={text.contractSignedOn}
                value={viewModel.contractSignedOn}
            />
            <Item
                label={text.contractStartsOn}
                value={viewModel.contractStartsOn}
            />
            <Item
                label={text.concessionaire}
                value={viewModel.concessionaire}
            />
        </View>
    );
}

function ZpbBody({
    viewModel,
}: {
    readonly viewModel: ConcessionTerminationInfoDocumentViewModel;
}): ReactElement {
    return (
        <View>
            <PdfText style={styles.sectionTitle}>
                {text.zpb.concessionSection}
            </PdfText>
            <Item
                label={text.zpb.concessionName}
                value={viewModel.concessionName}
            />
            <Item
                label={text.zpb.concessionObject}
                value={viewModel.objectSentence}
            />
            <PdfText style={styles.sectionTitle}>
                {text.zpb.contractSection}
            </PdfText>
            <ContractSection viewModel={viewModel} />
            <PdfText style={styles.sectionTitle}>
                {text.zpb.terminationSection}
            </PdfText>
            <Item
                label={text.zpb.terminationDate}
                value={viewModel.terminationDate}
            />
            <Item label={text.zpb.act} value={viewModel.act} />
            <PdfText style={[styles.item, styles.label]}>
                {text.zpb.legalBasis}
            </PdfText>
            <PdfText style={styles.item}>{viewModel.legalBasis}</PdfText>
            <Item
                label={text.zpb.objectAcceptanceDate}
                value={viewModel.objectAcceptanceDate}
            />
            <Item
                label={text.zpb.handoverProtocol}
                value={viewModel.handoverProtocol}
            />
            {viewModel.additionalInformation && (
                <View>
                    <PdfText style={styles.sectionTitle}>
                        {text.zpb.otherInformation}
                    </PdfText>
                    <PdfText style={styles.item}>
                        {viewModel.additionalInformation}
                    </PdfText>
                </View>
            )}
        </View>
    );
}

function ZuchkBody({
    viewModel,
}: {
    readonly viewModel: ConcessionTerminationInfoDocumentViewModel;
}): ReactElement {
    return (
        <View>
            <PdfText style={styles.sectionTitle}>
                {text.zuchk.concessionName}{" "}
                <PdfText style={styles.inlineValue}>
                    {viewModel.concessionName}
                </PdfText>
            </PdfText>
            <PdfText style={styles.sectionTitle}>
                {text.zuchk.contractSection}
            </PdfText>
            <ContractSection viewModel={viewModel} />
            <PdfText style={styles.sectionTitle}>
                {text.zuchk.terminationDate}{" "}
                <PdfText style={styles.inlineValue}>
                    {viewModel.terminationDate}
                </PdfText>
            </PdfText>
            <PdfText style={styles.sectionTitle}>
                {text.zuchk.legalBasis}
            </PdfText>
            <PdfText style={styles.item}>{viewModel.legalBasis}</PdfText>
            {viewModel.additionalInformation && (
                <View>
                    <PdfText style={styles.sectionTitle}>
                        {text.zuchk.otherInformation}
                    </PdfText>
                    <PdfText style={styles.item}>
                        {viewModel.additionalInformation}
                    </PdfText>
                </View>
            )}
        </View>
    );
}

export function ConcessionTerminationInfoDocumentPdf({
    viewModel,
}: {
    readonly viewModel: ConcessionTerminationInfoDocumentViewModel;
}): ReactElement {
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{text.title}</PdfText>
                <PdfText style={styles.title}>
                    {text.subtitleByLaw[viewModel.law]}
                </PdfText>
                <PdfText style={styles.reference}>
                    {text.legalReferenceByLaw[viewModel.law]}
                </PdfText>

                {viewModel.law === ConcessionLaw.Zpb ? (
                    <ZpbBody viewModel={viewModel} />
                ) : (
                    <ZuchkBody viewModel={viewModel} />
                )}

                <View style={styles.signatureBlock} wrap={false}>
                    <PdfText style={styles.signatureLine}>
                        {text.dateLine}
                    </PdfText>
                    <PdfText style={styles.signatureLine}>
                        {viewModel.signatureTitle}
                    </PdfText>
                    <PdfText style={styles.signatureLine}>
                        {viewModel.signatoryName}
                    </PdfText>
                    <PdfText style={styles.signatureLine}>
                        {text.signatureLine}
                    </PdfText>
                </View>
            </Page>
        </Document>
    );
}
