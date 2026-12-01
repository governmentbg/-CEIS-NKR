"use client";

import { IconDownload } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formatDateTime } from "@/building-blocks/application/format";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import type { Result } from "@/building-blocks/domain/result";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { attachConcessionTerminationInfoSignedDocumentAction } from "../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import type { ConcessionTerminationInfoRecordView } from "../application/get-concession-termination-info-view/get-concession-termination-info-view";
import { getSignedConcessionTerminationInfoDownloadUrlAction } from "../application/get-signed-concession-termination-info-download-url/get-signed-concession-termination-info-download-url.action";
import { publishConcessionTerminationInfoAction } from "../application/publish-concession-termination-info/publish-concession-termination-info.action";
import { removeConcessionTerminationInfoSignedDocumentAction } from "../application/remove-concession-termination-info-signed-document/remove-concession-termination-info-signed-document.action";
import { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";
import {
    signedConcessionTerminationInfoAllowedContentTypes,
    signedConcessionTerminationInfoMaxSizeBytes,
} from "../domain/signed-concession-termination-info-document";

const documents = str.concessions.terminationInfo.documents;

function useTerminationInfoAction() {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function run(
        action: () => Promise<Result>,
        successKeyword: Keyword,
        onSuccess?: () => void,
    ) {
        startTransition(async () => {
            const result = await action();

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            onSuccess?.();
            toast.success(t(successKeyword));
            router.refresh();
        });
    }

    return { isPending, run };
}

export function ConcessionTerminationInfoSigningSection({
    terminationInfo,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
}) {
    const t = useTranslator();
    const [isReplacing, setIsReplacing] = useState(false);
    const showActions =
        terminationInfo.status === ConcessionTerminationInfoStatus.Signed &&
        !isReplacing;

    return (
        <section className="grid gap-4 border-b border-slate-200 pb-6 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-bold">{t(documents.signingTitle)}</h2>
                <div className="flex items-center gap-2">
                    {terminationInfo.signedDocumentId && (
                        <SignedDocumentDownloadButton
                            terminationInfoId={terminationInfo.id}
                        />
                    )}
                    {showActions && (
                        <SignedDocumentActionsMenu
                            onReplaceAction={() => setIsReplacing(true)}
                            terminationInfoId={terminationInfo.id}
                        />
                    )}
                </div>
            </div>
            <SigningContent
                isReplacing={isReplacing}
                onReplaceDoneAction={() => setIsReplacing(false)}
                terminationInfo={terminationInfo}
            />
        </section>
    );
}

function SigningContent({
    terminationInfo,
    isReplacing,
    onReplaceDoneAction,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
    readonly isReplacing: boolean;
    readonly onReplaceDoneAction: () => void;
}) {
    const t = useTranslator();

    switch (terminationInfo.status) {
        case ConcessionTerminationInfoStatus.Published:
            return <PublishedSummary terminationInfo={terminationInfo} />;
        case ConcessionTerminationInfoStatus.Signed:
            if (isReplacing) {
                return (
                    <SignedDocumentUpload
                        onAttachedAction={onReplaceDoneAction}
                        onCancelAction={onReplaceDoneAction}
                        terminationInfoId={terminationInfo.id}
                    />
                );
            }

            return <AttachedSignedDocument terminationInfo={terminationInfo} />;
        case ConcessionTerminationInfoStatus.ReadyForSign:
            return (
                <SignedDocumentUpload terminationInfoId={terminationInfo.id} />
            );
        default:
            return (
                <p className="text-sm text-muted-foreground">
                    {t(documents.signingLocked)}
                </p>
            );
    }
}

function PublishedSummary({
    terminationInfo,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
}) {
    const t = useTranslator();

    return (
        <div className="grid gap-4">
            <Badge variant="success">
                {t(str.concessions.terminationInfo.statuses.published)}
            </Badge>
            <div className="grid gap-4 sm:grid-cols-2">
                <NkrFieldValue
                    label={t(documents.signedDocument)}
                    value={terminationInfo.signedDocumentName}
                />
                <NkrFieldValue
                    label={t(documents.publishedAt)}
                    value={formatDateTime(terminationInfo.publishedAt)}
                />
            </div>
        </div>
    );
}

function SignedDocumentActionsMenu({
    terminationInfoId,
    onReplaceAction,
}: {
    readonly terminationInfoId: string;
    readonly onReplaceAction: () => void;
}) {
    const { isPending, run } = useTerminationInfoAction();
    const [isRemoveOpen, setIsRemoveOpen] = useState(false);

    return (
        <>
            <NkrDropdownMenu
                align="end"
                triggerLabel={documents.signedDocumentActions}
            >
                <NkrDropdownMenuItem
                    disabled={isPending}
                    label={documents.replace}
                    onClick={onReplaceAction}
                />
                <NkrDropdownMenuItem
                    disabled={isPending}
                    label={documents.remove}
                    onClick={() => setIsRemoveOpen(true)}
                    variant="destructive"
                />
            </NkrDropdownMenu>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "red",
                    labelKeyword: isPending
                        ? documents.removing
                        : documents.remove,
                    disabled: isPending,
                    onClick: () =>
                        run(
                            () =>
                                removeConcessionTerminationInfoSignedDocumentAction(
                                    { terminationInfoId },
                                ),
                            documents.removed,
                            () => setIsRemoveOpen(false),
                        ),
                }}
                description={documents.removeConfirmDescription}
                keywords={[]}
                onOpenChangeAction={setIsRemoveOpen}
                open={isRemoveOpen}
                title={documents.removeConfirmTitle}
            />
        </>
    );
}

function AttachedSignedDocument({
    terminationInfo,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
}) {
    const t = useTranslator();
    const { isPending, run } = useTerminationInfoAction();
    const [isPublishOpen, setIsPublishOpen] = useState(false);
    const terminationInfoId = terminationInfo.id;

    return (
        <div className="grid gap-4">
            <NkrFieldValue
                label={t(documents.signedDocument)}
                value={terminationInfo.signedDocumentName}
            />
            <div className="flex justify-end">
                <Button
                    color="blue"
                    disabled={isPending}
                    onClick={() => setIsPublishOpen(true)}
                    type="button"
                >
                    {t(isPending ? documents.publishing : documents.publish)}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    labelKeyword: documents.publish,
                    disabled: isPending,
                    onClick: () =>
                        run(
                            () =>
                                publishConcessionTerminationInfoAction({
                                    terminationInfoId,
                                }),
                            documents.published,
                            () => setIsPublishOpen(false),
                        ),
                }}
                description={documents.publishConfirmDescription}
                keywords={[]}
                onOpenChangeAction={setIsPublishOpen}
                open={isPublishOpen}
                title={documents.publishConfirmTitle}
            />
        </div>
    );
}

function SignedDocumentUpload({
    terminationInfoId,
    onCancelAction,
    onAttachedAction,
}: {
    readonly terminationInfoId: string;
    readonly onCancelAction?: () => void;
    readonly onAttachedAction?: () => void;
}) {
    const t = useTranslator();
    const { isPending, run } = useTerminationInfoAction();

    function attach(signedDocumentId: string) {
        run(
            () =>
                attachConcessionTerminationInfoSignedDocumentAction({
                    terminationInfoId,
                    signedDocumentId,
                }),
            documents.attached,
            onAttachedAction,
        );
    }

    return (
        <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
                {t(documents.signingHint)}
            </p>
            <NkrDocumentDrop
                accept={signedConcessionTerminationInfoAllowedContentTypes}
                disabled={isPending}
                label={t(documents.signedDocument)}
                maxSizeBytes={signedConcessionTerminationInfoMaxSizeBytes}
                name="signedDocumentId"
                onUploadedAction={attach}
                required
                scopeId={terminationInfoId}
            />
            <p aria-live="polite" className="text-sm text-muted-foreground">
                {isPending ? t(documents.attaching) : null}
            </p>
            {onCancelAction && (
                <div className="flex justify-end">
                    <Button
                        disabled={isPending}
                        emphasis="tertiary"
                        onClick={onCancelAction}
                        type="button"
                    >
                        {t(documents.cancelReplace)}
                    </Button>
                </div>
            )}
        </div>
    );
}

function SignedDocumentDownloadButton({
    terminationInfoId,
}: {
    readonly terminationInfoId: string;
}) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function download() {
        startTransition(async () => {
            const result =
                await getSignedConcessionTerminationInfoDownloadUrlAction({
                    terminationInfoId,
                });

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
            {t(documents.downloadSigned)}
        </Button>
    );
}
