import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement, ReactNode } from "react";

import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import { ConcessionaireSelectionDecision } from "../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import {
    type ConcessionaireSelectionDecisionDocumentViewModel,
    type FirstRankedDecisionDocumentViewModel,
    formatAwardIntro,
    formatCommissionProtocolParagraph,
    formatConcessionValueItem,
    formatContractSigningTerm,
    formatDecisionNumberAndDate,
    formatGroupMember,
    formatLegalBasisParagraph,
    formatMotives,
    formatParticipant,
    formatSecondRankGroundParagraph,
    getContractSigningSubjectText,
    concessionaireSelectionDecisionDocumentText as text,
} from "./concessionaire-selection-decision-document-content";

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
    point: {
        flexDirection: "row",
        marginBottom: 8,
    },
    pointNumber: {
        width: 26,
    },
    pointBody: {
        flex: 1,
        textAlign: "justify",
    },
    subPoint: {
        flexDirection: "row",
        marginTop: 4,
    },
    subPointNumber: {
        width: 34,
    },
    subPointBody: {
        flex: 1,
        textAlign: "justify",
    },
    subSectionTitle: {
        marginTop: 6,
    },
    indented: {
        marginLeft: 12,
        marginTop: 4,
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
    // Short prose points are kept whole; points holding free-text the registry
    // caps at 4000 to 8000 characters can outgrow a page and must be allowed to
    // break, otherwise the overflow is clipped instead of continuing on the
    // next page.
    readonly isBreakable?: boolean;
}

function isFirstRankedViewModel(
    viewModel: ConcessionaireSelectionDecisionDocumentViewModel,
): viewModel is FirstRankedDecisionDocumentViewModel {
    return viewModel.kind === ConcessionaireSelectionDecisionKind.FirstRanked;
}

function SubPoint({
    number,
    children,
}: {
    readonly number: string;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <View style={styles.subPoint}>
            <PdfText style={styles.subPointNumber}>{number}</PdfText>
            <View style={styles.subPointBody}>{children}</View>
        </View>
    );
}

function AwardedParticipantBody({
    viewModel,
}: {
    readonly viewModel: ConcessionaireSelectionDecisionDocumentViewModel;
}): ReactElement {
    const { awardedParticipant, concessionName, kind, openingDecision } =
        viewModel;
    const indexedGroupMembers = awardedParticipant.groupMembers.map(
        (member, index) => ({ member, index }),
    );

    return (
        <View>
            <PdfText>
                {formatAwardIntro({ kind, openingDecision, concessionName })}
            </PdfText>
            <PdfText style={styles.indented}>
                {formatParticipant(awardedParticipant)}
            </PdfText>
            {awardedParticipant.isGroup && (
                <View>
                    <PdfText style={styles.subSectionTitle}>
                        {text.groupMembersIntro}
                    </PdfText>
                    {indexedGroupMembers.map(({ member, index }) => (
                        <PdfText key={index} style={styles.indented}>
                            {formatGroupMember(member)}
                        </PdfText>
                    ))}
                    <PdfText style={styles.subSectionTitle}>
                        {text.groupRepresentativeLabel}{" "}
                        {awardedParticipant.groupRepresentative ?? ""}
                    </PdfText>
                </View>
            )}
        </View>
    );
}

function SpecificationBody({
    viewModel,
    pointNumber,
}: {
    readonly viewModel: ConcessionaireSelectionDecisionDocumentViewModel;
    readonly pointNumber: number;
}): ReactElement {
    const indexedTechnicalRequirements =
        viewModel.technicalFunctionalRequirements.map((requirement, index) => ({
            requirement,
            index,
        }));
    const indexedFinancialItems = [
        formatConcessionValueItem(viewModel.concessionValue),
        ...viewModel.otherFinancialEconomicRequirements,
    ].map((item, index) => ({ item, index }));
    const indexedLegalRequirements = viewModel.legalRequirements.map(
        (requirement, index) => ({ requirement, index }),
    );

    return (
        <View>
            <PdfText>{text.specificationIntro}</PdfText>

            <SubPoint number={`${pointNumber}.1.`}>
                <PdfText>{text.technicalRequirementsTitle}</PdfText>
                {indexedTechnicalRequirements.map(({ requirement, index }) => (
                    <SubPoint
                        key={index}
                        number={`${pointNumber}.1.${index + 1}.`}
                    >
                        <PdfText>{requirement}</PdfText>
                    </SubPoint>
                ))}
            </SubPoint>

            <SubPoint number={`${pointNumber}.2.`}>
                <PdfText>{text.financialRequirementsTitle}</PdfText>
                {indexedFinancialItems.map(({ item, index }) => (
                    <SubPoint
                        key={index}
                        number={`${pointNumber}.2.${index + 1}.`}
                    >
                        <PdfText>{item}</PdfText>
                    </SubPoint>
                ))}
            </SubPoint>

            <SubPoint number={`${pointNumber}.3.`}>
                <PdfText>{text.legalRequirementsTitle}</PdfText>
                {indexedLegalRequirements.map(({ requirement, index }) => (
                    <SubPoint
                        key={index}
                        number={`${pointNumber}.3.${index + 1}.`}
                    >
                        <PdfText>{requirement}</PdfText>
                    </SubPoint>
                ))}
            </SubPoint>
        </View>
    );
}

function buildPoints(
    viewModel: ConcessionaireSelectionDecisionDocumentViewModel,
): NumberedPoint[] {
    const points: NumberedPoint[] = [];
    let counter = 0;
    const nextNumber = (): number => {
        counter += 1;
        return counter;
    };

    points.push({
        number: nextNumber(),
        body: <AwardedParticipantBody viewModel={viewModel} />,
    });

    const specificationNumber = nextNumber();
    points.push({
        number: specificationNumber,
        isBreakable: true,
        body: (
            <SpecificationBody
                pointNumber={specificationNumber}
                viewModel={viewModel}
            />
        ),
    });

    if (
        !isFirstRankedViewModel(viewModel) &&
        viewModel.improvementConditionRequired
    ) {
        points.push({
            number: nextNumber(),
            isBreakable: true,
            body: (
                <View>
                    <PdfText>{text.improvementConditionIntro}</PdfText>
                    <PdfText style={styles.indented}>
                        {viewModel.improvementConditions ?? ""}
                    </PdfText>
                </View>
            ),
        });
    }

    points.push({
        number: nextNumber(),
        body: (
            <View>
                <PdfText>{text.contractSigningSubjectIntro}</PdfText>
                <PdfText style={styles.indented}>
                    {getContractSigningSubjectText({
                        kind: viewModel.kind,
                        contractSigningSubject:
                            viewModel.contractSigningSubject,
                    })}
                </PdfText>
            </View>
        ),
    });

    points.push({
        number: nextNumber(),
        body: (
            <PdfText>
                {formatContractSigningTerm(viewModel.contractSigningTermDays)}
            </PdfText>
        ),
    });

    for (const item of viewModel.additionalDispositiveItems) {
        points.push({
            number: nextNumber(),
            isBreakable: true,
            body: <PdfText>{item}</PdfText>,
        });
    }

    points.push({
        number: nextNumber(),
        isBreakable: true,
        body: <PdfText>{formatMotives(viewModel.motives)}</PdfText>,
    });

    return points;
}

function Heading({
    viewModel,
}: {
    readonly viewModel: ConcessionaireSelectionDecisionDocumentViewModel;
}): ReactElement {
    if (isFirstRankedViewModel(viewModel)) {
        return <PdfText style={styles.title}>{text.title}</PdfText>;
    }

    return (
        <View>
            {text.secondRankTitleLines.map((line) => (
                <PdfText key={line} style={styles.title}>
                    {line}
                </PdfText>
            ))}
        </View>
    );
}

function FactualGroundParagraph({
    viewModel,
}: {
    readonly viewModel: ConcessionaireSelectionDecisionDocumentViewModel;
}): ReactElement {
    if (isFirstRankedViewModel(viewModel)) {
        return (
            <PdfText style={styles.paragraph}>
                {formatCommissionProtocolParagraph({
                    commissionProtocolNumber:
                        viewModel.commissionProtocolNumber,
                    commissionProtocolDate: viewModel.commissionProtocolDate,
                    concessionName: viewModel.concessionName,
                    commissionAppointmentAct:
                        viewModel.commissionAppointmentAct,
                    commissionAppointmentGrantor:
                        viewModel.commissionAppointmentGrantor,
                    otherFactualCircumstances:
                        viewModel.otherFactualCircumstances,
                })}
            </PdfText>
        );
    }

    return (
        <PdfText style={styles.paragraph}>
            {formatSecondRankGroundParagraph({
                previousAwardDecision: viewModel.previousAwardDecision,
                secondRankAwardReason: viewModel.secondRankAwardReason,
                otherFactualCircumstances: viewModel.otherFactualCircumstances,
            })}
        </PdfText>
    );
}

export function ConcessionaireSelectionDecisionDocumentPdf({
    viewModel,
}: {
    readonly viewModel: ConcessionaireSelectionDecisionDocumentViewModel;
}): ReactElement {
    const points = buildPoints(viewModel);

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <Heading viewModel={viewModel} />
                <PdfText style={styles.numberLine}>
                    {formatDecisionNumberAndDate({
                        decisionNumber: viewModel.decisionNumber,
                        decisionDate: viewModel.decisionDate,
                    })}
                </PdfText>

                <PdfText style={styles.paragraph}>
                    {formatLegalBasisParagraph({
                        kind: viewModel.kind,
                        concedentType: viewModel.concedentType,
                        isJointProcedure: viewModel.isJointProcedure,
                        additionalLegalBasis: viewModel.additionalLegalBasis,
                    })}
                </PdfText>

                <FactualGroundParagraph viewModel={viewModel} />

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
                    {
                        ConcessionaireSelectionDecision.notificationTextByKind[
                            viewModel.kind
                        ]
                    }
                </PdfText>
                <PdfText style={styles.paragraph}>
                    {
                        ConcessionaireSelectionDecision.appealTextByKind[
                            viewModel.kind
                        ]
                    }
                </PdfText>

                <View style={styles.signatureBlock} wrap={false}>
                    <PdfText style={styles.signatureLine}>
                        {text.concedentLabel} {viewModel.grantorTitle}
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
