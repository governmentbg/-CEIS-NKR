"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
    formValidationService,
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { RichTextEditor } from "@/components/rich-text-editor/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { updateSystemPageAction } from "../../application/update-system-page/update-system-page.action";
import type { UpdateSystemPageFormInput } from "../../application/update-system-page/update-system-page.validation";
import type { SystemPageType } from "../../domain/system-page-type";

export function SystemPageFormClient({
    type,
    htmlContent: initialHtmlContent,
}: {
    readonly type: SystemPageType;
    readonly htmlContent: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isDirty, setIsDirty] = useState(false);
    const [htmlContent, setHtmlContent] = useState(initialHtmlContent);

    const { isPending, error, formProps } =
        useFormAction<UpdateSystemPageFormInput>({
            // The type is closed over rather than submitted as a form field, so
            // one page's form can never address another page's content.
            action: (input) => updateSystemPageAction({ ...input, type }),
            successMessage: str.systemPages.update.saved,
            onSuccessAction: () => {
                setIsDirty(false);
                router.refresh();
            },
        });

    const {
        isDialogOpen: showUnsavedChanges,
        guard: guardDiscard,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty });

    function cancel() {
        setIsDirty(false);
        router.push("/admin/system-pages");
    }

    const htmlContentError = formValidationService.getFieldValidationError(
        error,
        "htmlContent",
        t,
    );

    return (
        <>
            <NkrForm
                className="grid gap-4"
                onChange={() => setIsDirty(true)}
                {...formProps}
            >
                <input
                    name="htmlContent"
                    readOnly
                    type="hidden"
                    value={htmlContent}
                />
                <Field data-invalid={Boolean(htmlContentError) || undefined}>
                    <FieldLabel>{t(str.systemPages.update.content)}</FieldLabel>
                    <RichTextEditor
                        content={htmlContent}
                        onChangeAction={(nextHtmlContent) => {
                            setHtmlContent(nextHtmlContent);
                            setIsDirty(true);
                        }}
                    />
                    {htmlContentError && (
                        <FieldError>{htmlContentError}</FieldError>
                    )}
                </Field>
                <div className="flex flex-wrap gap-2">
                    <Button
                        className="justify-self-start"
                        color="orange"
                        disabled={isPending}
                        type="submit"
                    >
                        {t(
                            isPending
                                ? str.systemPages.update.submitting
                                : str.systemPages.update.submit,
                        )}
                    </Button>
                    <Button
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={() => guardDiscard(cancel)}
                        type="button"
                    >
                        {t(str.systemPages.update.cancel)}
                    </Button>
                </div>
            </NkrForm>
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={showUnsavedChanges}
            />
        </>
    );
}
