"use client";

import { IconDownload, IconHistory } from "@tabler/icons-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { Translator } from "@/building-blocks/application/localization";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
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
import { exportConcessionAmendmentComparisonPdfAction } from "../application/export-concession-amendment-comparison-pdf/export-concession-amendment-comparison-pdf.action";
import type {
    BasicDataFieldDiff,
    BasicDataListDiff,
} from "../logic/basic-data-diff";
import type { ConcessionAmendmentComparisonView } from "../logic/concession-amendment-comparison-view";
import type {
    DocumentChange,
    DocumentTypeGroupDiff,
} from "../logic/documents-diff";

export function ConcessionAmendmentComparisonButton({
    concessionId,
    view,
}: {
    readonly concessionId: string;
    readonly view: ConcessionAmendmentComparisonView;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [isExporting, startExport] = useTransition();

    function downloadPdf() {
        startExport(async () => {
            const result = await exportConcessionAmendmentComparisonPdfAction({
                concessionId,
            });

            if (!result.isSuccess) {
                toast.error(
                    t(str.concessions.amendmentComparison.pdf.exportFailed),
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
                {t(str.concessions.amendmentComparison.triggerButton)}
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
                                ? str.concessions.amendmentComparison.pdf
                                      .downloading
                                : str.concessions.amendmentComparison.pdf
                                      .downloadButton,
                        )}
                    </Button>
                }
                onOpenChangeAction={setOpen}
                open={open}
                title={str.concessions.amendmentComparison.dialogTitle}
            >
                <div className="grid gap-6">
                    <BasicDataSection t={t} view={view.basicData} />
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
            {t(str.concessions.amendmentComparison.noChanges)}
        </p>
    );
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
            {values.map((value, index) => (
                <span
                    className={cn(
                        "inline-block w-fit rounded-md px-1.5 py-0.5",
                        valueChipClassName(tone),
                    )}
                    // biome-ignore lint/suspicious/noArrayIndexKey: a value repeats when a duplicate row changes, and a snapshot diff is never reordered
                    key={`${tone}-${index}`}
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
                        {t(str.concessions.amendmentComparison.fieldLabel)}
                    </TableHead>
                    <TableHead>
                        {t(str.concessions.amendmentComparison.oldValueLabel)}
                    </TableHead>
                    <TableHead>
                        {t(str.concessions.amendmentComparison.newValueLabel)}
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>{children}</TableBody>
        </Table>
    );
}

function FieldDiffRow({
    label,
    newValue,
    oldValue,
}: {
    readonly label: string;
    readonly newValue: string;
    readonly oldValue: string;
}) {
    return (
        <TableRow>
            <TableCell className="whitespace-normal align-top font-medium">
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

function BasicDataSection({
    t,
    view,
}: {
    readonly t: Translator;
    readonly view: ConcessionAmendmentComparisonView["basicData"];
}) {
    return (
        <section className="grid gap-2">
            <SectionHeading>
                {t(str.concessions.amendmentComparison.basicData.sectionTitle)}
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
                </DiffTable>
            )}
        </section>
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
    readonly view: ConcessionAmendmentComparisonView["documents"];
}) {
    return (
        <section className="grid gap-2">
            <SectionHeading>
                {t(str.concessions.amendmentComparison.documents.sectionTitle)}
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
