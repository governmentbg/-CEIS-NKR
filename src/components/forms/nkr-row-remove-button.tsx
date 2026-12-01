"use client";

import { IconTrash } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";

// Trailing control of a repeatable field row. Such a row is aligned to its top
// so a validation message under one field cannot push that field's control out
// of line with the rest; the blank spacer stands in for the sibling labels so
// the button still sits on the input line.
function NkrRowRemoveButton({
    label,
    onRemove,
    disabled,
}: {
    readonly label: string;
    readonly onRemove: () => void;
    readonly disabled?: boolean;
}) {
    return (
        <div className="flex flex-col gap-1">
            <span
                aria-hidden="true"
                className="hidden text-sm leading-snug sm:block"
            >
                &nbsp;
            </span>
            <Button
                aria-label={label}
                color="red"
                disabled={disabled}
                emphasis="tertiary"
                onClick={onRemove}
                size="icon"
                type="button"
            >
                <IconTrash />
            </Button>
        </div>
    );
}

export { NkrRowRemoveButton };
