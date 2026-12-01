"use client";

import { IconDownload, IconHistory } from "@tabler/icons-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { Translator } from "@/building-blocks/application/localization";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { PublicationFormDiffEntry } from "@/building-blocks/publication-forms-shared";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { cn } from "@/components/lib/utils";
import { downloadPdfPreview } from "@/components/pdf/download-pdf-preview";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { exportProcedureAmendmentComparisonPdfAction } from "../application/export-procedure-amendment-comparison-pdf/export-procedure-amendment-comparison-pdf.action";
import type { AwardCriterionWeightChange } from "../logic/award-criteria-diff";
import type {
    BasicDataFieldDiff,
    BasicDataListDiff,
} from "../logic/basic-data-diff";
import type { BusinessActivityChange } from "../logic/business-activities-diff";
import type {
    DocumentChange,
    DocumentTypeGroupDiff,
} from "../logic/documents-diff";
import type { ProcedureAmendmentComparisonView } from "../logic/procedure-amendment-comparison-view";

export function ProcedureAmendmentComparisonButton({
    procedureId,
    view,
}: {
    readonly procedureId: string;
    readonly view: ProcedureAmendmentComparisonView;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [isExporting, startExport] = useTransition();

    function downloadPdf() {
        startExport(async () => {
            const result = await exportProcedureAmendmentComparisonPdfAction({
                procedureId,
            });

            if (!result.isSuccess) {
                toast.error(
                    t(str.procedures.amendmentComparison.pdf.exportFailed),
                );

                return;
            }

            downloadPdfPreview(
                result.value.fileName,
                result.value.contentBase64,
            );
        });
    }

    return (
        <>
            <Button
                emphasis="secondary"
                onClick={() => setOpen(true)}
                type="button"
            >
                <IconHistory />
                {t(str.procedures.amendmentComparison.triggerButton)}
            </Button>
            <NkrDialog
                cancel={{ show: false }}
                className="sm:max-w-4xl"
                confirm={{ show: false }}
                footer={
                    <Button
                        disabled={isExporting}
                        emphasis="secondary"
                        onClick={downloadPdf}
                        type="button"
                    >
                        <IconDownload />
                        {t(
                            isExporting
                                ? str.procedures.amendmentComparison.pdf
                                      .downloading
                                : str.procedures.amendmentComparison.pdf
                                      .downloadButton,
                        )}
                    </Button>
                }
                onOpenChangeAction={setOpen}
                open={open}
                title={str.procedures.amendmentComparison.dialogTitle}
            >
                <div className="grid gap-6">
                    <BasicDataSection t={t} view={view.basicData} />
                    <PublicationFormSection t={t} view={view.publicationForm} />
                    <DocumentsSection t={t} view={view.documents} />
                </div>
            </NkrDialog>
        </>
    );
}

function SectionHeading({ children }: { readonly children: React.ReactNode }) {
    return (
        <h3 className="font-bold border-b border-slate-200 pb-1">{children}</h3>
    );
}

function NoChanges({ t }: { readonly t: Translator }) {
    return (
        <p className="text-sm text-muted-foreground">
            {t(str.procedures.amendmentComparison.noChanges)}
        </p>
    );
}

const indentClasses = ["", "pl-6", "pl-10", "pl-14"] as const;

function indentClass(depth: number): string {
    return indentClasses[Math.min(depth, indentClasses.length - 1)];
}

function valueChipClassName(tone: "old" | "new"): string {
    return tone === "old"
        ? "text-destructive decoration-2 bg-destructive/10"
        : "font-medium text-success-900 bg-success-400/30";
}

function ValueChip({
    tone,
    value,
}: {
    readonly tone: "old" | "new";
    readonly value: string;
}) {
    if (!value) {
        return <span className="text-muted-foreground">—</span>;
    }

    return (
        <span
            className={cn(
                "inline-block w-fit rounded-md px-1.5 py-0.5",
                valueChipClassName(tone),
            )}
        >
            {value}
        </span>
    );
}

function ValueChipStack({
    tone,
    values,
}: {
    readonly tone: "old" | "new";
    readonly values: readonly string[];
}) {
    if (values.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    return (
        <div className="flex flex-col gap-1">
            {values.map((value) => (
                <span
                    className={cn(
                        "inline-block w-fit rounded-md px-1.5 py-0.5",
                        valueChipClassName(tone),
                    )}
                    key={value}
                >
                    {value}
                </span>
            ))}
        </div>
    );
}

function DiffTable({
    children,
    t,
}: {
    readonly children: React.ReactNode;
    readonly t: Translator;
}) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>
                        {t(str.procedures.amendmentComparison.fieldLabel)}
                    </TableHead>
                    <TableHead>
                        {t(str.procedures.amendmentComparison.oldValueLabel)}
                    </TableHead>
                    <TableHead>
                        {t(str.procedures.amendmentComparison.newValueLabel)}
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>{children}</TableBody>
        </Table>
    );
}

function FieldDiffRow({
    depth = 0,
    label,
    newValue,
    oldValue,
}: {
    readonly depth?: number;
    readonly label: string;
    readonly newValue: string;
    readonly oldValue: string;
}) {
    return (
        <TableRow>
            <TableCell
                className={cn(
                    "whitespace-normal align-top font-medium",
                    indentClass(depth),
                )}
            >
                {label}
            </TableCell>
            <TableCell className="whitespace-normal align-top">
                <ValueChip tone="old" value={oldValue} />
            </TableCell>
            <TableCell className="whitespace-normal align-top">
                <ValueChip tone="new" value={newValue} />
            </TableCell>
        </TableRow>
    );
}

function ListDiffRow({ listDiff }: { readonly listDiff: BasicDataListDiff }) {
    return (
        <TableRow>
            <TableCell className="whitespace-normal align-top font-medium">
                {listDiff.label}
            </TableCell>
            <TableCell className="whitespace-normal align-top">
                <ValueChipStack tone="old" values={listDiff.removed} />
            </TableCell>
            <TableCell className="whitespace-normal align-top">
                <ValueChipStack tone="new" values={listDiff.added} />
            </TableCell>
        </TableRow>
    );
}

function HeadingRow({
    children,
    depth = 0,
}: {
    readonly children: React.ReactNode;
    readonly depth?: number;
}) {
    return (
        <TableRow>
            <TableCell
                className={cn(
                    "whitespace-normal bg-blacks-50 font-semibold",
                    indentClass(depth),
                )}
                colSpan={3}
            >
                {children}
            </TableCell>
        </TableRow>
    );
}

function MessageRow({
    children,
    depth = 0,
}: {
    readonly children: React.ReactNode;
    readonly depth?: number;
}) {
    return (
        <TableRow>
            <TableCell
                className={cn(
                    "whitespace-normal text-muted-foreground italic",
                    indentClass(depth),
                )}
                colSpan={3}
            >
                {children}
            </TableCell>
        </TableRow>
    );
}

function BasicDataSection({
    t,
    view,
}: {
    readonly t: Translator;
    readonly view: ProcedureAmendmentComparisonView["basicData"];
}) {
    return (
        <section className="grid gap-2">
            <SectionHeading>
                {t(str.procedures.amendmentComparison.basicData.sectionTitle)}
            </SectionHeading>
            {!view.hasChanges ? (
                <NoChanges t={t} />
            ) : (
                <DiffTable t={t}>
                    {view.fieldDiffs.map((field: BasicDataFieldDiff) => (
                        <FieldDiffRow
                            key={field.label}
                            label={field.label}
                            newValue={field.newValue}
                            oldValue={field.oldValue}
                        />
                    ))}
                    {view.listDiffs.map((listDiff: BasicDataListDiff) => (
                        <ListDiffRow key={listDiff.label} listDiff={listDiff} />
                    ))}
                    {view.awardCriteriaRemoved.map((criterion) => (
                        <FieldDiffRow
                            key={`criterion-removed-${criterion.criterionName}`}
                            label={criterion.criterionName}
                            newValue=""
                            oldValue={`${criterion.relativeWeight}%`}
                        />
                    ))}
                    {view.awardCriteriaAdded.map((criterion) => (
                        <FieldDiffRow
                            key={`criterion-added-${criterion.criterionName}`}
                            label={criterion.criterionName}
                            newValue={`${criterion.relativeWeight}%`}
                            oldValue=""
                        />
                    ))}
                    {view.awardCriteriaWeightChanged.map(
                        (change: AwardCriterionWeightChange) => (
                            <FieldDiffRow
                                key={change.criterionName}
                                label={change.criterionName}
                                newValue={`${change.newWeight}%`}
                                oldValue={`${change.oldWeight}%`}
                            />
                        ),
                    )}
                    {(view.businessActivitiesAdded.length > 0 ||
                        view.businessActivitiesRemoved.length > 0) && (
                        <ListDiffRow
                            listDiff={{
                                label: t(
                                    str.procedures.basicData
                                        .businessActivitiesSection.title,
                                ),
                                added: view.businessActivitiesAdded.map(
                                    (activity) => activity.description,
                                ),
                                removed: view.businessActivitiesRemoved.map(
                                    (activity) => activity.description,
                                ),
                            }}
                        />
                    )}
                    {view.businessActivitiesChanged.map(
                        (change: BusinessActivityChange) => (
                            <FieldDiffRow
                                key={change.key}
                                label={t(
                                    str.procedures.basicData
                                        .businessActivitiesSection.title,
                                )}
                                newValue={change.newDescription}
                                oldValue={change.oldDescription}
                            />
                        ),
                    )}
                </DiffTable>
            )}
        </section>
    );
}

function publicationFormEntryRows(
    entry: PublicationFormDiffEntry,
    depth: number,
    key: string,
): React.ReactNode[] {
    if (entry.kind === "field") {
        return [
            <FieldDiffRow
                depth={depth}
                key={key}
                label={entry.label}
                newValue={entry.newValue}
                oldValue={entry.oldValue}
            />,
        ];
    }

    const rows: React.ReactNode[] = [];

    if (entry.heading.length > 0) {
        rows.push(
            <HeadingRow depth={depth} key={`${key}-heading`}>
                {entry.heading}
            </HeadingRow>,
        );
    }

    if (entry.countChangeMessage) {
        rows.push(
            <MessageRow depth={depth + 1} key={`${key}-count`}>
                {entry.countChangeMessage}
            </MessageRow>,
        );

        return rows;
    }

    entry.entries.forEach((nested, index) => {
        rows.push(
            ...publicationFormEntryRows(nested, depth + 1, `${key}-${index}`),
        );
    });

    return rows;
}

function PublicationFormSection({
    t,
    view,
}: {
    readonly t: Translator;
    readonly view: ProcedureAmendmentComparisonView["publicationForm"];
}) {
    return (
        <section className="grid gap-2">
            <SectionHeading>
                {t(
                    str.procedures.amendmentComparison.publicationForm
                        .sectionTitle,
                )}
            </SectionHeading>
            <PublicationFormSectionContent t={t} view={view} />
        </section>
    );
}

function PublicationFormSectionContent({
    t,
    view,
}: {
    readonly t: Translator;
    readonly view: ProcedureAmendmentComparisonView["publicationForm"];
}) {
    if (view.notStarted) {
        return (
            <p className="text-sm text-muted-foreground">
                {t(
                    str.procedures.amendmentComparison.publicationForm
                        .notStarted,
                )}
            </p>
        );
    }

    if (!view.hasChanges) {
        return <NoChanges t={t} />;
    }

    return (
        <DiffTable t={t}>
            {view.entries.flatMap((entry, index) =>
                publicationFormEntryRows(entry, 0, `entry-${index}`),
            )}
        </DiffTable>
    );
}

function DocumentStateChip({
    description,
    extraLines,
    name,
    tone,
}: {
    readonly description: string;
    readonly extraLines?: readonly string[];
    readonly name: string;
    readonly tone: "old" | "new";
}) {
    if (!name) {
        return <span className="text-muted-foreground">—</span>;
    }

    return (
        <div
            className={cn(
                "flex w-fit flex-col gap-0.5 rounded-md px-1.5 py-1",
                valueChipClassName(tone),
            )}
        >
            <span className="font-medium">{name}</span>
            {description && <span>{description}</span>}
            {extraLines?.map((line) => (
                <span className="italic" key={line}>
                    {line}
                </span>
            ))}
        </div>
    );
}

function DocumentTypeRow({ children }: { readonly children: React.ReactNode }) {
    return (
        <TableRow className="hover:bg-blue-50">
            <TableCell
                className="whitespace-normal bg-blue-50 font-semibold text-blue-900"
                colSpan={3}
            >
                {children}
            </TableCell>
        </TableRow>
    );
}

function documentChangeRow(
    change: DocumentChange,
    key: string,
): React.ReactNode {
    if (change.kind === "added") {
        return (
            <TableRow key={key}>
                <TableCell className="whitespace-normal align-top" />
                <TableCell className="whitespace-normal align-top text-muted-foreground">
                    —
                </TableCell>
                <TableCell className="whitespace-normal align-top">
                    <DocumentStateChip
                        description={change.description}
                        name={change.name}
                        tone="new"
                    />
                </TableCell>
            </TableRow>
        );
    }

    if (change.kind === "removed") {
        return (
            <TableRow key={key}>
                <TableCell className="whitespace-normal align-top" />
                <TableCell className="whitespace-normal align-top">
                    <DocumentStateChip
                        description={change.description}
                        name={change.name}
                        tone="old"
                    />
                </TableCell>
                <TableCell className="whitespace-normal align-top text-muted-foreground">
                    —
                </TableCell>
            </TableRow>
        );
    }

    return (
        <TableRow key={key}>
            <TableCell className="whitespace-normal align-top" />
            <TableCell className="whitespace-normal align-top">
                <DocumentStateChip
                    description={change.oldDescription}
                    name={change.oldName}
                    tone="old"
                />
            </TableCell>
            <TableCell className="whitespace-normal align-top">
                <DocumentStateChip
                    description={change.newDescription}
                    extraLines={
                        change.reuploadNoteLabel
                            ? [change.reuploadNoteLabel]
                            : undefined
                    }
                    name={change.newName}
                    tone="new"
                />
            </TableCell>
        </TableRow>
    );
}

function DocumentsSection({
    t,
    view,
}: {
    readonly t: Translator;
    readonly view: ProcedureAmendmentComparisonView["documents"];
}) {
    return (
        <section className="grid gap-2">
            <SectionHeading>
                {t(str.procedures.amendmentComparison.documents.sectionTitle)}
            </SectionHeading>
            {!view.hasChanges ? (
                <NoChanges t={t} />
            ) : (
                <DiffTable t={t}>
                    {view.typeGroups.flatMap((group: DocumentTypeGroupDiff) => [
                        <DocumentTypeRow key={`${group.typeLabel}-heading`}>
                            {group.typeLabel}
                        </DocumentTypeRow>,
                        ...group.changes.map((change, index) =>
                            documentChangeRow(
                                change,
                                `${group.typeLabel}-${index}`,
                            ),
                        ),
                    ])}
                </DiffTable>
            )}
        </section>
    );
}
