"use client";

import { IconDownload } from "@tabler/icons-react";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";

import { formatDate } from "@/building-blocks/application/format";
import {
    formValidationService,
    toFieldNameIssuePaths,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type AllowedDocumentFileContentType,
    downloadFileFromUrl,
} from "@/building-blocks/document-client";
import type { Result } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";

type DecisionSigningInput = {
    readonly signedDocumentId: string;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
};

type DecisionSignedUploadProps = {
    readonly decisionId: string;
    readonly isSigned: boolean;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
    readonly allowedContentTypes: ReadonlyArray<AllowedDocumentFileContentType>;
    readonly maxSizeBytes: number;
    /** When false the decision has not reached the signing step yet. */
    readonly canSign?: boolean;
    readonly onSignAction: (input: DecisionSigningInput) => Promise<Result>;
};

type FormState = {
    readonly signedDocumentId: string | null;
    readonly decisionNumber: string;
    readonly decisionDate: Date | null;
};

const initialState: FormState = {
    signedDocumentId: null,
    decisionNumber: "",
    decisionDate: null,
};

function DecisionSignedUpload({
    decisionId,
    isSigned,
    decisionNumber,
    decisionDate,
    allowedContentTypes,
    maxSizeBytes,
    canSign = true,
    onSignAction: onSign,
}: DecisionSignedUploadProps) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(initialState);

    const buildInput = useCallback(
        (): DecisionSigningInput => ({
            signedDocumentId: state.signedDocumentId ?? "",
            decisionNumber: state.decisionNumber,
            decisionDate: state.decisionDate ?? new Date(Number.NaN),
        }),
        [state],
    );

    const { isPending, error, formProps } = useFormAction<DecisionSigningInput>(
        {
            action: async (input) => toFieldNameIssuePaths(await onSign(input)),
            successMessage: str.procedures.decision.signing.signed,
            toInputAction: buildInput,
        },
    );

    if (isSigned) {
        return (
            <DecisionSignedSummary
                decisionDate={decisionDate}
                decisionNumber={decisionNumber}
            />
        );
    }

    if (!canSign) {
        return (
            <p className="text-sm text-muted-foreground">
                {t(str.procedures.decision.signing.notYetAvailable)}
            </p>
        );
    }

    return (
        <NkrForm className="grid gap-6" {...formProps}>
            <p className="text-sm text-muted-foreground">
                {t(str.procedures.decision.signing.hint)}
            </p>

            <FieldSet disabled={isPending}>
                <div className="grid gap-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text25}
                            label={t(
                                str.procedures.decision.signing.decisionNumber,
                            )}
                            name="decisionNumber"
                            onChange={(event) =>
                                setState((current) => ({
                                    ...current,
                                    decisionNumber: event.target.value,
                                }))
                            }
                            required
                            resultError={error}
                            showRequiredMark
                            value={state.decisionNumber}
                        />
                        <NkrDatePicker
                            label={str.procedures.decision.signing.decisionDate}
                            name="decisionDate"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    decisionDate: value ?? null,
                                }))
                            }
                            required
                            resultError={error}
                            showRequiredMark
                            value={state.decisionDate}
                        />
                    </div>

                    <NkrDocumentDrop
                        accept={allowedContentTypes}
                        label={t(
                            str.procedures.decision.signing.signedDocument,
                        )}
                        maxSizeBytes={maxSizeBytes}
                        name="signedDocumentId"
                        onClearAction={() =>
                            setState((current) => ({
                                ...current,
                                signedDocumentId: null,
                            }))
                        }
                        onUploadedAction={(documentId) =>
                            setState((current) => ({
                                ...current,
                                signedDocumentId: documentId,
                            }))
                        }
                        required
                        resultError={error}
                        scopeId={decisionId}
                        showRequiredMark
                    />
                </div>
            </FieldSet>

            <div className="flex justify-end">
                <Button
                    color="blue"
                    disabled={isPending || !state.signedDocumentId}
                    type="submit"
                >
                    {isPending
                        ? t(str.procedures.decision.signing.submitting)
                        : t(str.procedures.decision.signing.submit)}
                </Button>
            </div>
        </NkrForm>
    );
}

function DecisionSignedSummary({
    decisionNumber,
    decisionDate,
}: {
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}) {
    const t = useTranslator();

    return (
        <div className="grid gap-4">
            <Badge variant="success">
                {t(str.procedures.decision.signing.signedBadge)}
            </Badge>
            <div className="grid gap-4 sm:grid-cols-2">
                <NkrFieldValue
                    label={t(str.procedures.decision.signing.decisionNumber)}
                    value={decisionNumber}
                />
                <NkrFieldValue
                    label={t(str.procedures.decision.signing.decisionDate)}
                    value={decisionDate ? formatDate(decisionDate) : null}
                />
            </div>
        </div>
    );
}

function SignedDecisionDownloadButton({
    onResolveUrlAction: onResolveUrl,
}: {
    readonly onResolveUrlAction: () => Promise<
        Result<{ readonly url: string }>
    >;
}) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function download() {
        startTransition(async () => {
            const result = await onResolveUrl();

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (!(await downloadFileFromUrl(result.value.url))) {
                toast.error(t(str.core.documents.downloadFailed));
            }
        });
    }

    return (
        <Button
            color="blue"
            disabled={isPending}
            emphasis="tertiary"
            onClick={download}
            size="sm"
            type="button"
        >
            <IconDownload />
            {t(str.procedures.decision.signing.downloadSigned)}
        </Button>
    );
}

// The signed decision of a decision that carries a publication: the download is
// an archive served by a route handler, so it needs no action round-trip.
function SignedDecisionArchiveDownloadButton({
    archiveUrl,
}: {
    readonly archiveUrl: string;
}) {
    const t = useTranslator();

    return (
        <Button
            color="blue"
            emphasis="tertiary"
            onClick={() => {
                void downloadFileFromUrl(archiveUrl);
            }}
            size="sm"
            type="button"
        >
            <IconDownload />
            {t(str.procedures.decision.signing.downloadSigned)}
        </Button>
    );
}

export type { DecisionSigningInput };
export {
    DecisionSignedSummary,
    DecisionSignedUpload,
    SignedDecisionArchiveDownloadButton,
    SignedDecisionDownloadButton,
};
