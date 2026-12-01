"use client";

import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type CultureType,
    cultureTypes,
} from "@/building-blocks/domain/culture-type";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { updateSubscriptionLocaleAction } from "../application/update-subscription-locale/update-subscription-locale.action";
import type {
    CanonicalNewConcessionsFilter,
    ConcessionChangesFilter,
} from "../domain/new-concessions-filter";
import type {
    CanonicalNewProceduresFilter,
    ProcedureChangesFilter,
} from "../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../domain/subscription-filter-type";
import type {
    EmailSubscriptionManagementRelatedItem,
    EmailSubscriptionManagementRow,
} from "../infrastructure/models/subscription-read-models";
import { NewConcessionsFilterDialog } from "./new-concessions-filter-dialog";
import {
    concessionSubjectKeywords,
    concessionKindKeywords as newConcessionsKindKeywords,
} from "./new-concessions-filter-fields";
import { NewProceduresFilterDialog } from "./new-procedures-filter-dialog";
import {
    concessionKindKeywords as newProceduresKindKeywords,
    procedureTypeKeywords,
    subjectTypeKeywords,
} from "./new-procedures-filter-fields";
import { RemoveSubscriptionFilterDialog } from "./remove-subscription-filter-dialog";

const localeLabelKeywords: Record<CultureType, Keyword> = {
    bg: str.core.languages.bg,
    en: str.core.languages.en,
};

type DialogState =
    | { readonly kind: "add-new-procedures" }
    | {
          readonly kind: "edit-new-procedures";
          readonly filterId: string;
          readonly filter: CanonicalNewProceduresFilter;
      }
    | { readonly kind: "add-new-concessions" }
    | {
          readonly kind: "edit-new-concessions";
          readonly filterId: string;
          readonly filter: CanonicalNewConcessionsFilter;
      }
    | null;

type FilterField = {
    readonly key: string;
    readonly label: string;
    readonly value: string;
};

function labelsFor<TValue extends string>(
    values: readonly string[],
    keywords: Record<TValue, Keyword>,
    t: (keyword: Keyword) => string,
): string[] {
    return values.map((value) => {
        const keyword = keywords[value as TValue];
        return keyword ? t(keyword) : value;
    });
}

// Some applied-filter keywords already end in a colon and some don't, so the
// row renders its own separator and strips whichever the keyword supplied.
function toFieldLabel(label: string): string {
    return label.replace(/:\s*$/, "");
}

function createFieldAppenders(
    fields: FilterField[],
    t: (keyword: Keyword) => string,
) {
    const addText = (
        key: string,
        labelKeyword: Keyword,
        value: string | null,
    ) => {
        if (value) {
            fields.push({ key, label: toFieldLabel(t(labelKeyword)), value });
        }
    };

    const addEach = <TValue extends string>(
        key: string,
        labelKeyword: Keyword,
        values: readonly string[],
        keywords: Record<TValue, Keyword>,
    ) => {
        if (values.length > 0) {
            fields.push({
                key,
                label: toFieldLabel(t(labelKeyword)),
                value: labelsFor(values, keywords, t).join(", "),
            });
        }
    };

    return { addText, addEach };
}

function describeNewProceduresFilter(
    filter: CanonicalNewProceduresFilter,
    t: (keyword: Keyword) => string,
): FilterField[] {
    const labels = str.procedures.publicRegister.appliedFilters;
    const fields: FilterField[] = [];
    const { addText, addEach } = createFieldAppenders(fields, t);

    addText("concessionName", labels.concessionName, filter.concessionName);
    addText("concedentName", labels.concedentName, filter.concedentName);
    addEach(
        "concessionKinds",
        labels.concessionKind,
        filter.concessionKinds,
        newProceduresKindKeywords,
    );
    addEach(
        "procedureTypes",
        labels.procedureType,
        filter.procedureTypes,
        procedureTypeKeywords,
    );
    addEach(
        "subjectTypes",
        labels.concessionSubject,
        filter.subjectTypes,
        subjectTypeKeywords,
    );

    if (filter.isAboveEuropeanThreshold !== null) {
        fields.push({
            key: "threshold",
            label: toFieldLabel(t(labels.threshold)),
            value: t(
                filter.isAboveEuropeanThreshold
                    ? str.procedures.myProcedures.euThreshold.above
                    : str.procedures.myProcedures.euThreshold.below,
            ),
        });
    }

    return fields;
}

function describeNewConcessionsFilter(
    filter: CanonicalNewConcessionsFilter,
    t: (keyword: Keyword) => string,
): FilterField[] {
    const labels = str.concessions.publicRegister.appliedFilters;
    const fields: FilterField[] = [];
    const { addText, addEach } = createFieldAppenders(fields, t);

    addText("concessionName", labels.concessionName, filter.concessionName);
    addText("concedentName", labels.concedentName, filter.concedentName);
    addText(
        "concessionaireName",
        labels.concessionaireName,
        filter.concessionaireName,
    );
    addEach(
        "concessionKinds",
        labels.concessionKind,
        filter.concessionKinds,
        newConcessionsKindKeywords,
    );
    addEach(
        "subjectTypes",
        labels.concessionSubject,
        filter.subjectTypes,
        concessionSubjectKeywords,
    );

    if (filter.isAboveEuropeanThreshold !== null) {
        fields.push({
            key: "threshold",
            label: toFieldLabel(t(labels.threshold)),
            value: t(
                filter.isAboveEuropeanThreshold
                    ? str.concessions.myConcessions.euThreshold.above
                    : str.concessions.myConcessions.euThreshold.below,
            ),
        });
    }

    return fields;
}

function describeRelatedItem(
    relatedItem: EmailSubscriptionManagementRelatedItem | null,
    publicationNumberKeyword: Keyword,
    fallbackId: string,
    t: (keyword: Keyword) => string,
): string {
    if (!relatedItem) {
        return fallbackId;
    }

    const parts = [relatedItem.concessionName];
    if (relatedItem.publicationNumber) {
        parts.push(
            `${t(publicationNumberKeyword)} ${relatedItem.publicationNumber}`,
        );
    }

    return parts.join(" · ");
}

export function ManageSubscriptionsView({
    canChangeLanguage,
    subscription,
}: {
    readonly canChangeLanguage: boolean;
    readonly subscription: EmailSubscriptionManagementRow;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isLocalePending, startLocaleTransition] = useTransition();
    const [dialog, setDialog] = useState<DialogState>(null);
    const [removingFilterId, setRemovingFilterId] = useState<string | null>(
        null,
    );

    const newProcedures = subscription.filters.filter(
        (filter) => filter.type === SubscriptionFilterType.NewProcedures,
    );
    const procedureChanges = subscription.filters.filter(
        (filter) => filter.type === SubscriptionFilterType.ProcedureChanges,
    );
    const newConcessions = subscription.filters.filter(
        (filter) => filter.type === SubscriptionFilterType.NewConcessions,
    );
    const concessionChanges = subscription.filters.filter(
        (filter) => filter.type === SubscriptionFilterType.ConcessionChanges,
    );

    function handleLocaleChange(locale: CultureType) {
        startLocaleTransition(async () => {
            const result = await updateSubscriptionLocaleAction({
                emailSubscriptionId: subscription.id,
                locale,
            });

            if (result.isSuccess) {
                toast.success(t(str.subscriptions.manage.localeSaved));
                router.refresh();
                return;
            }

            formValidationService.showToastError(result.error, t);
        });
    }

    return (
        <div className="grid gap-8">
            <section className="grid gap-4 border-b border-slate-200 pb-6 sm:flex sm:items-end sm:justify-between sm:gap-6">
                <div>
                    <div className="text-sm font-extrabold">
                        {t(str.subscriptions.emailLabel)}
                    </div>
                    <div className="mt-1 break-all text-sm font-semibold">
                        {subscription.email}
                    </div>
                </div>
                <div className="w-full sm:max-w-xs">
                    {canChangeLanguage && (
                        <NkrSelect
                            disabled={isLocalePending}
                            label={t(str.subscriptions.manage.localeLabel)}
                            onValueChange={(value) =>
                                value &&
                                handleLocaleChange(value as CultureType)
                            }
                            options={cultureTypes.map((cultureType) => ({
                                value: cultureType,
                                label: t(localeLabelKeywords[cultureType]),
                            }))}
                            value={subscription.locale}
                        />
                    )}
                </div>
            </section>

            {subscription.filters.length === 0 && (
                <p className="text-sm font-semibold text-slate-600">
                    {t(str.subscriptions.manage.emptyState)}
                </p>
            )}

            <FilterSection
                onAddAction={() => setDialog({ kind: "add-new-procedures" })}
                rowCount={newProcedures.length}
                titleKeyword={
                    str.subscriptions.manage.newProceduresSectionTitle
                }
            >
                {newProcedures.map((filter) => (
                    <FilterRow
                        key={filter.id}
                        fields={describeNewProceduresFilter(
                            filter.filter as CanonicalNewProceduresFilter,
                            t,
                        )}
                        onEditAction={() =>
                            setDialog({
                                kind: "edit-new-procedures",
                                filterId: filter.id,
                                filter: filter.filter as CanonicalNewProceduresFilter,
                            })
                        }
                        onRemoveAction={() => setRemovingFilterId(filter.id)}
                        label={t(str.subscriptions.manage.noCriteriaSelected)}
                    />
                ))}
            </FilterSection>

            <FilterSection
                rowCount={procedureChanges.length}
                titleKeyword={
                    str.subscriptions.manage.procedureChangesSectionTitle
                }
            >
                {procedureChanges.map((filter) => {
                    const { procedureId } =
                        filter.filter as ProcedureChangesFilter;

                    return (
                        <FilterRow
                            key={filter.id}
                            href={`/procedures/${procedureId}`}
                            label={describeRelatedItem(
                                filter.relatedItem,
                                str.procedures.myProcedures.publicationNumber,
                                procedureId,
                                t,
                            )}
                            onRemoveAction={() =>
                                setRemovingFilterId(filter.id)
                            }
                        />
                    );
                })}
            </FilterSection>

            <FilterSection
                onAddAction={() => setDialog({ kind: "add-new-concessions" })}
                rowCount={newConcessions.length}
                titleKeyword={
                    str.subscriptions.manage.newConcessionsSectionTitle
                }
            >
                {newConcessions.map((filter) => (
                    <FilterRow
                        key={filter.id}
                        fields={describeNewConcessionsFilter(
                            filter.filter as CanonicalNewConcessionsFilter,
                            t,
                        )}
                        onEditAction={() =>
                            setDialog({
                                kind: "edit-new-concessions",
                                filterId: filter.id,
                                filter: filter.filter as CanonicalNewConcessionsFilter,
                            })
                        }
                        onRemoveAction={() => setRemovingFilterId(filter.id)}
                        label={t(str.subscriptions.manage.noCriteriaSelected)}
                    />
                ))}
            </FilterSection>

            <FilterSection
                rowCount={concessionChanges.length}
                titleKeyword={
                    str.subscriptions.manage.concessionChangesSectionTitle
                }
            >
                {concessionChanges.map((filter) => {
                    const { concessionId } =
                        filter.filter as ConcessionChangesFilter;

                    return (
                        <FilterRow
                            key={filter.id}
                            href={`/concessions/${concessionId}`}
                            label={describeRelatedItem(
                                filter.relatedItem,
                                str.concessions.detail.publicationNumber,
                                concessionId,
                                t,
                            )}
                            onRemoveAction={() =>
                                setRemovingFilterId(filter.id)
                            }
                        />
                    );
                })}
            </FilterSection>

            <NewProceduresFilterDialog
                editing={
                    dialog?.kind === "edit-new-procedures"
                        ? { filterId: dialog.filterId, filter: dialog.filter }
                        : null
                }
                emailSubscriptionId={subscription.id}
                onOpenChangeAction={(open) => !open && setDialog(null)}
                open={
                    dialog?.kind === "add-new-procedures" ||
                    dialog?.kind === "edit-new-procedures"
                }
            />
            <NewConcessionsFilterDialog
                editing={
                    dialog?.kind === "edit-new-concessions"
                        ? { filterId: dialog.filterId, filter: dialog.filter }
                        : null
                }
                emailSubscriptionId={subscription.id}
                onOpenChangeAction={(open) => !open && setDialog(null)}
                open={
                    dialog?.kind === "add-new-concessions" ||
                    dialog?.kind === "edit-new-concessions"
                }
            />
            <RemoveSubscriptionFilterDialog
                emailSubscriptionId={subscription.id}
                filterId={removingFilterId}
                onOpenChangeAction={(open) =>
                    !open && setRemovingFilterId(null)
                }
                open={removingFilterId !== null}
            />
        </div>
    );
}

function FilterSection({
    titleKeyword,
    rowCount,
    onAddAction,
    children,
}: {
    readonly titleKeyword: Keyword;
    readonly rowCount: number;
    readonly onAddAction?: () => void;
    readonly children: React.ReactNode;
}) {
    const t = useTranslator();

    return (
        <section className="grid gap-3">
            <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">{t(titleKeyword)}</h2>
                {onAddAction && (
                    <Button
                        color="blue"
                        emphasis="secondary"
                        onClick={onAddAction}
                        type="button"
                    >
                        <IconPlus className="size-4" aria-hidden="true" />
                        {t(str.subscriptions.manage.addAction)}
                    </Button>
                )}
            </div>
            {rowCount > 0 ? (
                <ul className="grid gap-4">{children}</ul>
            ) : (
                <p className="text-sm text-slate-500">—</p>
            )}
        </section>
    );
}

function FilterRow({
    label,
    fields,
    href,
    onEditAction,
    onRemoveAction,
}: {
    readonly label?: string;
    readonly fields?: readonly FilterField[];
    readonly href?: string;
    readonly onEditAction?: () => void;
    readonly onRemoveAction: () => void;
}) {
    const t = useTranslator();

    return (
        <li className="flex gap-3 items-center rounded-lg border border-blue-100 bg-blue-50 p-4">
            <div className="flex-1">
                <FilterRowContent label={label} fields={fields} href={href} />
            </div>
            <div className="flex gap-2 self-start">
                {onEditAction && (
                    <Button
                        aria-label={t(str.subscriptions.manage.editAction)}
                        emphasis="tertiary"
                        onClick={onEditAction}
                        size="icon-sm"
                        type="button"
                    >
                        <IconPencil aria-hidden="true" />
                    </Button>
                )}
                <Button
                    aria-label={t(str.subscriptions.manage.removeAction)}
                    emphasis="tertiary"
                    onClick={onRemoveAction}
                    size="icon-sm"
                    type="button"
                >
                    <IconTrash aria-hidden="true" />
                </Button>
            </div>
        </li>
    );
}

function FilterRowContent({
    label,
    fields,
    href,
}: {
    readonly label?: string;
    readonly fields?: readonly FilterField[];
    readonly href?: string;
}) {
    if (href && label) {
        return (
            <Link
                className="font-bold text-blue-700 text-base underline underline-offset-2"
                href={href}
            >
                {label}
            </Link>
        );
    }

    if (fields && fields.length > 0) {
        return (
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                {fields.map((field) => (
                    <div key={field.key} className="grid gap-0.5">
                        <span className="text-blue-600 text-sm">
                            {field.label}
                        </span>
                        <span className="text-base font-semibold">
                            {field.value}
                        </span>
                    </div>
                ))}
            </div>
        );
    }

    return <span className="text-sm text-slate-500">{label ?? "-"}</span>;
}
