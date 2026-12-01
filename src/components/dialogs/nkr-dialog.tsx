"use client";

import type * as React from "react";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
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
};

export function NkrDialog({
    open,
    onOpenChangeAction,
    title,
    description,
    children,
    className,
    showCloseButton = true,
    cancel = {},
    confirm = {},
    footer,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    /** Localized title keyword, translated inside the dialog. */
    readonly title: Keyword;
    /** Localized description keyword, translated inside the dialog. */
    readonly description?: Keyword;
    readonly children?: React.ReactNode;
    readonly className?: string;
    readonly showCloseButton?: boolean;
    /** Cancel button config. Set `show: false` to hide it. */
    readonly cancel?: FooterButton;
    /** Confirm button config. Set `show: false` to hide it. */
    readonly confirm?: ConfirmButton;
    /** Replaces the default Cancel/Confirm footer entirely when provided. */
    readonly footer?: React.ReactNode;
}) {
    const t = useTranslator();

    const showCancel = cancel.show ?? true;
    const showConfirm = confirm.show ?? true;
    // When both default buttons are hidden and no custom footer is given, hide
    // the footer entirely.
    const showFooter = footer != null || showCancel || showConfirm;

    return (
        <Dialog onOpenChange={onOpenChangeAction} open={open}>
            <DialogContent
                className={className}
                showCloseButton={showCloseButton}
            >
                <DialogHeader>
                    <DialogTitle>{t(title)}</DialogTitle>
                    {description && (
                        <DialogDescription>{t(description)}</DialogDescription>
                    )}
                </DialogHeader>

                {/* Without a footer nothing else closes the dialog off, so the
                    body carries the bottom spacing itself. */}
                <DialogBody className={showFooter ? undefined : "pb-4"}>
                    {children}
                </DialogBody>

                {showFooter && (
                    <DialogFooter>
                        {footer ?? (
                            <>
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
                            </>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    );
}
