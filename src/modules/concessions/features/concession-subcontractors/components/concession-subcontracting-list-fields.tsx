"use client";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";

export type ConcessionSubcontractingListRow = {
    readonly key: string;
    readonly id: string | null;
    readonly value: string;
};

export function ConcessionSubcontractingListFields({
    name,
    heading,
    addLabel,
    valueLabel,
    removeLabel,
    maxLength,
    rows,
    disabled,
    onAdd,
    onUpdate,
    onRemove,
}: {
    readonly name: string;
    readonly heading: Keyword;
    readonly addLabel: Keyword;
    readonly valueLabel: Keyword;
    readonly removeLabel: Keyword;
    readonly maxLength: number;
    readonly rows: readonly ConcessionSubcontractingListRow[];
    readonly disabled?: boolean;
    readonly onAdd: () => void;
    readonly onUpdate: (key: string, value: string) => void;
    readonly onRemove: (key: string) => void;
}) {
    const t = useTranslator();

    return (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="font-bold">{t(heading)}</h3>
                <Button
                    color="blue"
                    disabled={disabled}
                    emphasis="secondary"
                    onClick={onAdd}
                    size="sm"
                    type="button"
                >
                    {t(addLabel)}
                </Button>
            </div>
            <div className="grid gap-3">
                {rows.map((row, index) => (
                    <div
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                        key={row.key}
                    >
                        <NkrTextarea
                            characterLimit={maxLength}
                            label={t(valueLabel)}
                            maxLength={maxLength}
                            name={`${name}.${index}.value`}
                            onChange={(event) =>
                                onUpdate(row.key, event.target.value)
                            }
                            showRequiredMark
                            value={row.value}
                        />
                        <NkrRowRemoveButton
                            disabled={disabled}
                            label={t(removeLabel)}
                            onRemove={() => onRemove(row.key)}
                        />
                    </div>
                ))}
            </div>
        </section>
    );
}
