// A narrower shape than `React.KeyboardEvent<HTMLInputElement>` so the handler
// stays trivially testable without mocking a full synthetic event; any real
// keyboard event is structurally assignable to it.
type NumericKeyDownEvent = {
    readonly key: string;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly currentTarget: {
        readonly value: string;
        readonly selectionStart?: number | null;
        readonly selectionEnd?: number | null;
    };
    readonly preventDefault: () => void;
};

const decimalSeparatorPattern = /[.,]/;
const minusSignPattern = /-/;

// The text a keystroke would land on once it overwrites the current selection
// (e.g. a select-all before retyping). A separator inside the selection is
// about to be removed, so it must not count against the "only one" checks
// below the way a separator elsewhere in the value does.
function textAfterReplacingSelection(
    target: NumericKeyDownEvent["currentTarget"],
): string {
    const start = target.selectionStart ?? null;
    const end = target.selectionEnd ?? null;

    if (start === null || end === null || start === end) {
        return target.value;
    }

    return target.value.slice(0, start) + target.value.slice(end);
}

// Every non-character key (Backspace, Delete, arrows, Tab, ...) reports a
// `key` longer than one code point, so length alone tells typed digits apart
// from navigation/editing keys without an explicit allow-list.
export function restrictNumericKeyDown(
    event: NumericKeyDownEvent,
    options?: {
        readonly allowDecimal?: boolean;
        readonly allowNegative?: boolean;
    },
): void {
    if (event.ctrlKey || event.metaKey || event.key.length !== 1) {
        return;
    }

    const remainingValue = textAfterReplacingSelection(event.currentTarget);
    const isDigit = event.key >= "0" && event.key <= "9";
    const isDecimalSeparator =
        (options?.allowDecimal ?? false) &&
        (event.key === "." || event.key === ",") &&
        !decimalSeparatorPattern.test(remainingValue);
    const selectionStart = event.currentTarget.selectionStart;
    const isAtValueStart =
        selectionStart != null
            ? selectionStart === 0
            : event.currentTarget.value.length === 0;
    const isMinusSign =
        (options?.allowNegative ?? false) &&
        event.key === "-" &&
        !minusSignPattern.test(remainingValue) &&
        isAtValueStart;

    if (!isDigit && !isDecimalSeparator && !isMinusSign) {
        event.preventDefault();
    }
}
