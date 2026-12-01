import { IconLock } from "@tabler/icons-react";

type NkrFieldValueProps = {
    readonly label: React.ReactNode;
    readonly value: React.ReactNode;
};

function isEmptyValue(value: React.ReactNode) {
    return value === null || value === undefined || value === "";
}

function NkrFieldValue({ label, value }: NkrFieldValueProps) {
    return (
        <div className="grid gap-1">
            <span className="text-sm font-bold text-blue-900">{label}</span>
            <span className="text-sm text-blacks-700">
                {isEmptyValue(value) ? "—" : value}
            </span>
        </div>
    );
}

// A read-only, system-derived value shown as plain text rather than a disabled
// input: the field is never editable, so a real form control would be
// misleading. The lock icon marks it as auto-filled from source data.
function NkrReadOnlyFieldValue({ label, value }: NkrFieldValueProps) {
    return (
        <div className="grid gap-1">
            <span className="flex items-start gap-1 text-sm font-bold leading-snug">
                <IconLock
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0"
                />
                {label}
            </span>
            <span className="text-sm">{isEmptyValue(value) ? "—" : value}</span>
        </div>
    );
}

export type { NkrFieldValueProps };
export { NkrFieldValue, NkrReadOnlyFieldValue };
