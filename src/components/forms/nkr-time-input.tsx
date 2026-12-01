"use client";

import * as React from "react";

import {
    formatTimeText,
    normalizeTimeText,
} from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrTextInput } from "@/components/forms/nkr-input";

type NkrTimeInputProps = {
    label?: React.ReactNode;
    name?: string;
    value: string;
    disabled?: boolean;
    required?: boolean;
    showRequiredMark?: boolean;
    invalid?: boolean;
    // Id of an error element owned by a parent field, so the input points at the
    // message that describes it even though it does not render that message.
    describedBy?: string;
    onValueChange: (value: string) => void;
};

const completeTimePattern = /^\d{2}:\d{2}(?::\d{2})?$/;
const maxTimeTextLength = 8;

// A native `type="time"` input renders AM/PM whenever the browser UI locale is
// a 12-hour one, and no attribute can force the Bulgarian 24-hour standard the
// registry displays everywhere. The time is therefore typed into a plain text
// input and normalized on blur. Only "" or a complete, valid 24-hour time is
// committed upstream, so stored answers stay as well-formed as a native picker
// kept them; text that cannot be read as a time reverts on blur to the last
// committed value.
function NkrTimeInput({
    label,
    name,
    value,
    disabled,
    required,
    showRequiredMark = required,
    invalid,
    describedBy,
    onValueChange,
}: NkrTimeInputProps) {
    const t = useTranslator();
    const [text, setText] = React.useState(() => toDisplayText(value));
    const lastCommitted = React.useRef(value);

    // An upstream value this component did not commit (a binding, a reset)
    // replaces whatever is being typed, mirroring the editor's buffered fields.
    React.useEffect(() => {
        if (value !== lastCommitted.current) {
            lastCommitted.current = value;
            setText(toDisplayText(value));
        }
    }, [value]);

    const commit = (next: string) => {
        if (next !== lastCommitted.current) {
            lastCommitted.current = next;
            onValueChange(next);
        }
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const next = event.target.value
            .replaceAll(/[^\d:]/g, "")
            .slice(0, maxTimeTextLength);

        setText(next);

        if (next === "") {
            commit("");

            return;
        }

        if (completeTimePattern.test(next)) {
            const normalized = normalizeTimeText(next);

            if (normalized) {
                commit(normalized);
            }
        }
    };

    const handleBlur = () => {
        const normalized = text === "" ? "" : normalizeTimeText(text);

        if (normalized === null) {
            setText(toDisplayText(lastCommitted.current));

            return;
        }

        setText(normalized);
        commit(normalized);
    };

    return (
        <NkrTextInput
            label={label}
            name={name}
            inputMode="numeric"
            placeholder={t(str.core.timePicker.placeholder)}
            maxLength={maxTimeTextLength}
            value={text}
            disabled={disabled}
            required={required}
            showRequiredMark={showRequiredMark}
            invalid={invalid}
            describedBy={describedBy}
            onChange={handleChange}
            onBlur={handleBlur}
        />
    );
}

function toDisplayText(value: string): string {
    return value === "" ? "" : formatTimeText(value);
}

export type { NkrTimeInputProps };
export { NkrTimeInput };
