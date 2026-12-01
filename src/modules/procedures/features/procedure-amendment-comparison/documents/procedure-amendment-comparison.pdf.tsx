import { Document, Page, StyleSheet, View } from "@react-pdf/renderer";
import type { ReactElement } from "react";

import { formatDateTime } from "@/building-blocks/application/format";
import { PdfText, pdfSerifFontFamily } from "@/building-blocks/pdf";
import type { PublicationFormDiffEntry } from "@/building-blocks/publication-forms-shared";
import type {
    BasicDataFieldDiff,
    BasicDataListDiff,
} from "../logic/basic-data-diff";
import type {
    DocumentChange,
    DocumentTypeGroupDiff,
} from "../logic/documents-diff";
import type { ProcedureAmendmentComparisonView } from "../logic/procedure-amendment-comparison-view";

export interface ProcedureAmendmentComparisonPdfChrome {
    readonly documentTitle: string;
    readonly generatedAtLabel: string;
    readonly noChangesLabel: string;
    readonly oldValueLabel: string;
    readonly newValueLabel: string;
    readonly basicDataSectionTitle: string;
    readonly publicationFormSectionTitle: string;
    readonly publicationFormNotStarted: string;
    readonly documentsSectionTitle: string;
}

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
        marginBottom: 4,
    },
    subtitle: {
        textAlign: "center",
        marginBottom: 4,
    },
    generatedAt: {
        textAlign: "center",
        marginBottom: 18,
        fontSize: 9,
        color: "#555555",
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: "bold",
        marginTop: 16,
        marginBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: "#cccccc",
        paddingBottom: 4,
    },
    noChanges: {
        fontSize: 10,
        color: "#555555",
    },
    row: {
        marginBottom: 6,
    },
    rowLabel: {
        fontWeight: "bold",
    },
    valueLine: {
        marginLeft: 8,
        marginTop: 1,
    },
    valueLineLabel: {
        fontSize: 8,
        color: "#666666",
    },
    groupHeading: {
        fontWeight: "bold",
        marginTop: 8,
        marginBottom: 4,
    },
    changeBlock: {
        marginBottom: 8,
    },
    changeName: {
        fontWeight: "bold",
    },
    documentDescription: {
        fontSize: 9,
        color: "#555555",
    },
});

function em(value: string): string {
    return value.length > 0 ? value : "—";
}

const indentStep = 12;
// A label or an old value stranded at a page break from what follows it reads as
// belonging to another field. Blocks are held together by requiring room for the
// first lines of what follows rather than by `wrap={false}`, which silently drops
// whatever of a block does not fit on one page.
const labelPresenceAhead = 28;

function indentStyle(depth: number): { marginLeft: number } {
    return { marginLeft: depth * indentStep };
}

function FieldRow({
    label,
    oldValue,
    newValue,
    chrome,
    depth = 0,
}: {
    readonly label: string;
    readonly oldValue: string;
    readonly newValue: string;
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
    readonly depth?: number;
}): ReactElement {
    return (
        <View style={[styles.row, indentStyle(depth)]}>
            <PdfText
                minPresenceAhead={labelPresenceAhead}
                style={styles.rowLabel}
            >
                {label}
            </PdfText>
            <PdfText style={styles.valueLine}>
                <PdfText style={styles.valueLineLabel}>
                    {chrome.oldValueLabel}:{" "}
                </PdfText>
                {em(oldValue)}
            </PdfText>
            <PdfText style={styles.valueLine}>
                <PdfText style={styles.valueLineLabel}>
                    {chrome.newValueLabel}:{" "}
                </PdfText>
                {em(newValue)}
            </PdfText>
        </View>
    );
}

function ListDiffBlock({
    listDiff,
}: {
    readonly listDiff: BasicDataListDiff;
}): ReactElement {
    return (
        <View style={styles.row}>
            <PdfText
                minPresenceAhead={labelPresenceAhead}
                style={styles.rowLabel}
            >
                {listDiff.label}
            </PdfText>
            {listDiff.added.map((value) => (
                <PdfText key={`added-${value}`}>+ {value}</PdfText>
            ))}
            {listDiff.removed.map((value) => (
                <PdfText key={`removed-${value}`}>− {value}</PdfText>
            ))}
        </View>
    );
}

function PublicationFormEntry({
    entry,
    chrome,
    depth = 0,
}: {
    readonly entry: PublicationFormDiffEntry;
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
    readonly depth?: number;
}): ReactElement {
    if (entry.kind === "field") {
        return (
            <FieldRow
                chrome={chrome}
                depth={depth}
                label={entry.label}
                newValue={entry.newValue}
                oldValue={entry.oldValue}
            />
        );
    }

    return (
        <View>
            {entry.heading.length > 0 && (
                <PdfText style={[styles.groupHeading, indentStyle(depth)]}>
                    {entry.heading}
                </PdfText>
            )}
            {entry.countChangeMessage ? (
                <PdfText style={indentStyle(depth + 1)}>
                    {entry.countChangeMessage}
                </PdfText>
            ) : (
                entry.entries.map((nested, index) => (
                    <PublicationFormEntry
                        chrome={chrome}
                        depth={depth + 1}
                        entry={nested}
                        // biome-ignore lint/suspicious/noArrayIndexKey: a snapshot diff computed once per export, never reordered
                        key={index}
                    />
                ))
            )}
        </View>
    );
}

function DocumentChangeBlock({
    change,
    chrome,
}: {
    readonly change: DocumentChange;
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
}): ReactElement {
    if (change.kind !== "updated") {
        return (
            <View style={styles.changeBlock}>
                <PdfText
                    minPresenceAhead={labelPresenceAhead}
                    style={styles.changeName}
                >
                    {change.name}
                </PdfText>
                {change.description && (
                    <PdfText style={styles.documentDescription}>
                        {change.description}
                    </PdfText>
                )}
            </View>
        );
    }

    return (
        <View style={styles.changeBlock}>
            <PdfText
                minPresenceAhead={labelPresenceAhead}
                style={styles.valueLine}
            >
                <PdfText style={styles.valueLineLabel}>
                    {chrome.oldValueLabel}:{" "}
                </PdfText>
                {em(change.oldName)}
            </PdfText>
            {change.oldDescription && (
                <PdfText style={[styles.documentDescription, styles.valueLine]}>
                    {change.oldDescription}
                </PdfText>
            )}
            <PdfText style={styles.valueLine}>
                <PdfText style={styles.valueLineLabel}>
                    {chrome.newValueLabel}:{" "}
                </PdfText>
                {em(change.newName)}
            </PdfText>
            {change.newDescription && (
                <PdfText style={[styles.documentDescription, styles.valueLine]}>
                    {change.newDescription}
                </PdfText>
            )}
            {change.reuploadNoteLabel && (
                <PdfText style={[styles.documentDescription, styles.valueLine]}>
                    {change.reuploadNoteLabel}
                </PdfText>
            )}
        </View>
    );
}

function DocumentTypeGroup({
    group,
    chrome,
}: {
    readonly group: DocumentTypeGroupDiff;
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
}): ReactElement {
    return (
        <View>
            <PdfText style={styles.groupHeading}>{group.typeLabel}</PdfText>
            {group.changes.map((change, index) => (
                <DocumentChangeBlock
                    change={change}
                    chrome={chrome}
                    // biome-ignore lint/suspicious/noArrayIndexKey: a snapshot diff computed once per export, never reordered
                    key={`${change.kind}-${index}`}
                />
            ))}
        </View>
    );
}

function PublicationFormSectionContent({
    publicationForm,
    chrome,
}: {
    readonly publicationForm: ProcedureAmendmentComparisonView["publicationForm"];
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
}): ReactElement {
    if (publicationForm.notStarted) {
        return (
            <PdfText style={styles.noChanges}>
                {chrome.publicationFormNotStarted}
            </PdfText>
        );
    }

    if (!publicationForm.hasChanges) {
        return (
            <PdfText style={styles.noChanges}>{chrome.noChangesLabel}</PdfText>
        );
    }

    return (
        <>
            {publicationForm.entries.map((entry, index) => (
                <PublicationFormEntry
                    chrome={chrome}
                    entry={entry}
                    // biome-ignore lint/suspicious/noArrayIndexKey: a snapshot diff computed once per export, never reordered
                    key={index}
                />
            ))}
        </>
    );
}

export function ProcedureAmendmentComparisonPdf({
    view,
    chrome,
}: {
    readonly view: ProcedureAmendmentComparisonView;
    readonly chrome: ProcedureAmendmentComparisonPdfChrome;
}): ReactElement {
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PdfText style={styles.title}>{chrome.documentTitle}</PdfText>
                <PdfText style={styles.subtitle}>
                    {view.header.concessionName}
                    {view.header.publicationNumber
                        ? ` (№ ${view.header.publicationNumber})`
                        : ""}
                </PdfText>
                <PdfText style={styles.subtitle}>
                    {view.header.concedentName}
                </PdfText>
                <PdfText style={styles.generatedAt}>
                    {chrome.generatedAtLabel}:{" "}
                    {formatDateTime(view.generatedAt)}
                </PdfText>

                <PdfText style={styles.sectionTitle}>
                    {chrome.basicDataSectionTitle}
                </PdfText>
                {view.basicData.hasChanges ? (
                    <>
                        {view.basicData.fieldDiffs.map(
                            (field: BasicDataFieldDiff) => (
                                <FieldRow
                                    chrome={chrome}
                                    key={field.label}
                                    label={field.label}
                                    newValue={field.newValue}
                                    oldValue={field.oldValue}
                                />
                            ),
                        )}
                        {view.basicData.listDiffs.map((listDiff) => (
                            <ListDiffBlock
                                key={listDiff.label}
                                listDiff={listDiff}
                            />
                        ))}
                        {view.basicData.awardCriteriaAdded.map((criterion) => (
                            <PdfText
                                key={`criterion-added-${criterion.criterionName}`}
                            >
                                + {criterion.criterionName} (
                                {criterion.relativeWeight}%)
                            </PdfText>
                        ))}
                        {view.basicData.awardCriteriaRemoved.map(
                            (criterion) => (
                                <PdfText
                                    key={`criterion-removed-${criterion.criterionName}`}
                                >
                                    − {criterion.criterionName} (
                                    {criterion.relativeWeight}%)
                                </PdfText>
                            ),
                        )}
                        {view.basicData.awardCriteriaWeightChanged.map(
                            (change) => (
                                <FieldRow
                                    chrome={chrome}
                                    key={change.criterionName}
                                    label={change.criterionName}
                                    newValue={`${change.newWeight}%`}
                                    oldValue={`${change.oldWeight}%`}
                                />
                            ),
                        )}
                        {view.basicData.businessActivitiesAdded.map(
                            (activity) => (
                                <PdfText key={`activity-added-${activity.key}`}>
                                    + {activity.description}
                                </PdfText>
                            ),
                        )}
                        {view.basicData.businessActivitiesRemoved.map(
                            (activity) => (
                                <PdfText
                                    key={`activity-removed-${activity.key}`}
                                >
                                    − {activity.description}
                                </PdfText>
                            ),
                        )}
                        {view.basicData.businessActivitiesChanged.map(
                            (change) => (
                                <View key={`activity-changed-${change.key}`}>
                                    <PdfText>− {change.oldDescription}</PdfText>
                                    <PdfText>+ {change.newDescription}</PdfText>
                                </View>
                            ),
                        )}
                    </>
                ) : (
                    <PdfText style={styles.noChanges}>
                        {chrome.noChangesLabel}
                    </PdfText>
                )}

                <PdfText style={styles.sectionTitle}>
                    {chrome.publicationFormSectionTitle}
                </PdfText>
                <PublicationFormSectionContent
                    chrome={chrome}
                    publicationForm={view.publicationForm}
                />

                <PdfText style={styles.sectionTitle}>
                    {chrome.documentsSectionTitle}
                </PdfText>
                {view.documents.hasChanges ? (
                    view.documents.typeGroups.map((group) => (
                        <DocumentTypeGroup
                            chrome={chrome}
                            group={group}
                            key={group.typeLabel}
                        />
                    ))
                ) : (
                    <PdfText style={styles.noChanges}>
                        {chrome.noChangesLabel}
                    </PdfText>
                )}
            </Page>
        </Document>
    );
}
