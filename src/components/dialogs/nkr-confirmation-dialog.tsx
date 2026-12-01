"use client";

import {
    type Keyword,
    str,
    type TranslationValues,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogBody,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

type FooterButton = {
    /** Set to false to hide this button. Defaults to true. */
    readonly show?: boolean;
    /** Localized label keyword. Falls back to the default Cancel/Confirm copy. */
    readonly labelKeyword?: Keyword;
    readonly disabled?: boolean;
    readonly onClick?: () => void;
};

type ConfirmButton = FooterButton & {
    /** Submit lets the button trigger an enclosing form. Defaults to "button". */
    readonly type?: "button" | "submit";
    /** Button color, e.g. "red" for destructive confirmations. */
    readonly color?: React.ComponentProps<typeof Button>["color"];
};

export function NkrConfirmationDialog({
    open,
    onOpenChangeAction,
    title,
    description,
    descriptionValues,
    keywords = [],
    children,
    className,
    showCloseButton = true,
    cancel = {},
    confirm = {},
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    /** Localized title keyword, translated inside the dialog. */
    readonly title: Keyword;
    /** Localized description keyword, translated inside the dialog. */
    readonly description?: Keyword;
    /** Values interpolated into the description's `{{placeholder}}` tokens. */
    readonly descriptionValues?: TranslationValues;
    /** Localized keywords rendered as a list in the dialog body. */
    readonly keywords?: readonly Keyword[];
    /** Custom body content rendered after the keyword list. */
    readonly children?: React.ReactNode;
    readonly className?: string;
    readonly showCloseButton?: boolean;
    /** Cancel button config. Set `show: false` to hide it. */
    readonly cancel?: FooterButton;
    /** Confirm button config. Set `show: false` to hide it. */
    readonly confirm?: ConfirmButton;
}) {
    const t = useTranslator();

    const showCancel = cancel.show ?? true;
    const showConfirm = confirm.show ?? true;
    const showFooter = showCancel || showConfirm;

    return (
        <Dialog onOpenChange={onOpenChangeAction} open={open}>
            <DialogContent
                className={className}
                showCloseButton={showCloseButton}
            >
                <DialogHeader>
                    <DialogTitle>{t(title)}</DialogTitle>
                    {description && (
                        <DialogDescription>
                            {t(description, descriptionValues)}
                        </DialogDescription>
                    )}
                </DialogHeader>

                <DialogBody className={cn("gap-2", showFooter ? "" : "pb-4")}>
                    {keywords.map((keyword) => (
                        <div key={keyword}>{t(keyword)}</div>
                    ))}
                    {children}
                </DialogBody>

                {showFooter && (
                    <DialogFooter>
                        {showCancel && (
                            <DialogClose
                                disabled={cancel.disabled}
                                render={<Button emphasis="secondary" />}
                                onClick={cancel.onClick}
                            >
                                {t(
                                    cancel.labelKeyword ??
                                        str.core.dialog.cancel,
                                )}
                            </DialogClose>
                        )}
                        {showConfirm && (
                            <Button
                                color={confirm.color}
                                disabled={confirm.disabled}
                                type={confirm.type ?? "button"}
                                onClick={confirm.onClick}
                            >
                                {t(
                                    confirm.labelKeyword ??
                                        str.core.dialog.confirm,
                                )}
                            </Button>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    );
}
