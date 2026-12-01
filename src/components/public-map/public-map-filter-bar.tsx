"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrTableSearch } from "@/components/common/nkr-table-search";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import type { PublicMapStatusOption } from "./public-map-filters";

type PublicMapFilterBarProps = {
    readonly statusOptions: readonly PublicMapStatusOption[];
    readonly selectedStatuses: readonly string[];
    readonly onStatusesChange: (values: readonly string[]) => void;
    readonly thresholdOptions: readonly PublicMapStatusOption[];
    readonly threshold: string;
    readonly onThresholdChange: (value: string) => void;
    readonly textDefaultValue: string;
    readonly hasActiveFilters: boolean;
    readonly onClearFilters: () => void;
};

export function PublicMapFilterBar({
    statusOptions,
    selectedStatuses,
    onStatusesChange,
    thresholdOptions,
    threshold,
    onThresholdChange,
    textDefaultValue,
    hasActiveFilters,
    onClearFilters,
}: PublicMapFilterBarProps) {
    const t = useTranslator();
    const labels = str.core.map.filters;
    const statusLabel = t(labels.statusLabel);
    const thresholdLabel = t(labels.thresholdLabel);

    return (
        <div className="flex flex-wrap items-start gap-2">
            <div className="w-44">
                <NkrMultiCombobox
                    emptyText={t(labels.statusNoResults)}
                    onValuesChange={onStatusesChange}
                    options={statusOptions}
                    placeholder={statusLabel}
                    values={selectedStatuses}
                />
            </div>
            <div className="w-44">
                <NkrSelect
                    onValueChange={(value) => onThresholdChange(value ?? "")}
                    options={thresholdOptions}
                    placeholder={thresholdLabel}
                    value={threshold}
                />
            </div>
            <NkrTableSearch
                className="h-11 w-44"
                defaultValue={textDefaultValue}
                placeholder={labels.textPlaceholder}
                searchParam="text"
            />
            {hasActiveFilters && (
                <Button
                    className="border-transparent bg-transparent text-blue-500 underline underline-offset-2 hover:bg-transparent hover:text-blue-400 active:bg-transparent active:text-blue-700"
                    emphasis="tertiary"
                    onClick={onClearFilters}
                    type="button"
                >
                    {t(labels.clear)}
                </Button>
            )}
        </div>
    );
}
