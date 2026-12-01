"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    formValidationService,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    allowedDocumentImageContentTypes,
    calculateFileSha256Hash,
    DocumentImageMaxSizeBytes,
    isAllowedDocumentImageContentType,
} from "@/building-blocks/document-client";
import {
    type CultureType,
    cultureTypes,
} from "@/building-blocks/domain/culture-type";
import type { Result } from "@/building-blocks/domain/result";
import { phoneMaxLength } from "@/building-blocks/domain/validation";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import {
    firstNameMaxLength,
    lastNameMaxLength,
    workPositionMaxLength,
} from "../domain/user";

type UpdateCurrentUserProfileAction = (input: {
    readonly email: string;
    readonly culture: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly middleName: string;
    readonly phone: string;
    readonly workPosition: string;
}) => Promise<Result>;

type CreatePresignedUploadUrlAction = (input: {
    readonly contentType: string;
    readonly isPrivate: boolean;
    readonly name: string;
    readonly scopeId: string | null;
    readonly sha256Hash: string;
    readonly size: number;
}) => Promise<
    Result<{
        readonly document: {
            readonly bucket: string;
            readonly cloudName: string;
            readonly contentType: string;
            readonly id: string;
            readonly name: string;
            readonly scopeId: string | null;
            readonly sha256Hash: string;
            readonly size: number;
        };
        readonly uploadUrl: string;
        readonly uploadValidation: string;
    }>
>;

type CreateDocumentAction = (input: {
    readonly bucket: string;
    readonly cloudName: string;
    readonly contentType: string;
    readonly id: string;
    readonly name: string;
    readonly scopeId: string | null;
    readonly sha256Hash: string;
    readonly size: number;
    readonly uploadValidation: string;
}) => Promise<Result<{ readonly documentId: string }>>;

type UpdateImageAction = (input: {
    readonly documentId: string;
}) => Promise<Result<{ readonly imageUrl: string }>>;

const cultureLabelKeywords: Record<CultureType, Keyword> = {
    bg: str.core.languages.bg,
    en: str.core.languages.en,
};

export type UserProfileFormModel = {
    readonly culture: CultureType;
    readonly email: string;
    readonly firstName: string;
    readonly id: string;
    readonly imageUrl: string | null;
    readonly lastName: string | null;
    readonly middleName: string | null;
    readonly phone: string | null;
    readonly workPosition: string | null;
};

export function UserProfileForm({
    action,
    canChangeLanguage,
    createDocumentAction,
    createPresignedUploadUrlAction,
    profile,
    updateImageAction,
}: {
    readonly action: UpdateCurrentUserProfileAction;
    readonly canChangeLanguage: boolean;
    readonly createDocumentAction: CreateDocumentAction;
    readonly createPresignedUploadUrlAction: CreatePresignedUploadUrlAction;
    readonly profile: UserProfileFormModel;
    readonly updateImageAction: UpdateImageAction;
}) {
    const t = useTranslator();
    const { isPending, formProps } = useFormAction<{
        email: string;
        culture: string;
        firstName: string;
        lastName: string;
        middleName: string;
        phone: string;
        workPosition: string;
    }>({
        action,
        successMessage: str.core.userProfile.saved,
    });
    const savedProfileKey = JSON.stringify([
        profile.culture,
        profile.email,
        profile.firstName,
        profile.lastName,
        profile.middleName,
        profile.phone,
        profile.workPosition,
    ]);

    return (
        <div className="grid max-w-2xl gap-6">
            <UserProfileImageUpload
                createDocumentAction={createDocumentAction}
                imageUrl={profile.imageUrl}
                scopeId={profile.id}
                createPresignedUploadUrlAction={createPresignedUploadUrlAction}
                updateImageAction={updateImageAction}
            />

            <NkrForm
                key={savedProfileKey}
                className="grid gap-5"
                {...formProps}
            >
                <NkrTextInput
                    autoComplete="email"
                    defaultValue={profile.email}
                    label={t(str.core.userProfile.email)}
                    name="email"
                    placeholder={t(str.core.userProfile.emailPlaceholder)}
                    type="email"
                />

                <NkrTextInput
                    autoComplete="given-name"
                    defaultValue={profile.firstName}
                    label={t(str.core.userProfile.firstName)}
                    name="firstName"
                    type="text"
                    characterLimit={firstNameMaxLength}
                />

                <NkrTextInput
                    defaultValue={profile.middleName ?? ""}
                    label={t(str.core.userProfile.middleName)}
                    name="middleName"
                    type="text"
                    characterLimit={firstNameMaxLength}
                />

                <NkrTextInput
                    autoComplete="family-name"
                    defaultValue={profile.lastName ?? ""}
                    label={t(str.core.userProfile.lastName)}
                    name="lastName"
                    type="text"
                    characterLimit={lastNameMaxLength}
                />

                <NkrTextInput
                    defaultValue={profile.workPosition ?? ""}
                    label={t(str.core.userProfile.workPosition)}
                    name="workPosition"
                    type="text"
                    characterLimit={workPositionMaxLength}
                />

                <NkrTextInput
                    autoComplete="tel"
                    defaultValue={profile.phone ?? ""}
                    label={t(str.core.userProfile.phone)}
                    name="phone"
                    placeholder={t(str.core.userProfile.phonePlaceholder)}
                    type="tel"
                    characterLimit={phoneMaxLength}
                />

                {canChangeLanguage ? (
                    <NkrSelect
                        defaultValue={profile.culture}
                        label={t(str.core.userProfile.culture)}
                        name="culture"
                        options={cultureTypes.map((cultureType) => ({
                            label: t(cultureLabelKeywords[cultureType]),
                            value: cultureType,
                        }))}
                    />
                ) : (
                    <input
                        type="hidden"
                        name="culture"
                        defaultValue={profile.culture}
                    />
                )}

                <div className="pt-1">
                    <Button
                        className="w-full sm:w-auto"
                        color="orange"
                        disabled={isPending}
                        type="submit"
                    >
                        {isPending
                            ? t(str.core.userProfile.saving)
                            : t(str.core.userProfile.save)}
                    </Button>
                </div>
            </NkrForm>
        </div>
    );
}

function UserProfileImageUpload({
    createDocumentAction,
    createPresignedUploadUrlAction,
    imageUrl,
    scopeId,
    updateImageAction,
}: {
    readonly createDocumentAction: CreateDocumentAction;
    readonly createPresignedUploadUrlAction: CreatePresignedUploadUrlAction;
    readonly imageUrl: string | null;
    readonly scopeId: string;
    readonly updateImageAction: UpdateImageAction;
}) {
    const t = useTranslator();
    const [currentImageUrl, setCurrentImageUrl] = useState(imageUrl);
    const [isPending, startTransition] = useTransition();

    return (
        <section className="grid gap-3 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-4">
                <div className="grid size-20 place-items-center overflow-hidden rounded bg-slate-100 text-lg font-extrabold text-[#2b5279] ring-1 ring-slate-200">
                    {currentImageUrl ? (
                        <div
                            aria-label={t(str.core.userProfile.image)}
                            className="size-full bg-cover bg-center"
                            role="img"
                            style={{
                                backgroundImage: `url("${currentImageUrl.replaceAll('"', '\\"')}")`,
                            }}
                        />
                    ) : (
                        <span aria-hidden="true">--</span>
                    )}
                </div>

                <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded bg-[#2b5279] px-4 text-xs font-extrabold text-white transition hover:bg-[#244866] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#f8b711]">
                    <input
                        accept={allowedDocumentImageContentTypes.join(",")}
                        className="sr-only"
                        disabled={isPending}
                        onChange={(event) => {
                            const file = event.currentTarget.files?.[0] ?? null;
                            event.currentTarget.value = "";

                            if (!file) {
                                return;
                            }

                            startTransition(async () => {
                                await uploadImage({
                                    createDocumentAction,
                                    createPresignedUploadUrlAction,
                                    file,
                                    scopeId,
                                    setCurrentImageUrl,
                                    t,
                                    updateImageAction,
                                });
                            });
                        }}
                        type="file"
                    />
                    {isPending
                        ? t(str.core.userProfile.imageUploading)
                        : t(str.core.userProfile.imageChoose)}
                </label>
            </div>
        </section>
    );
}

async function uploadImage({
    createDocumentAction,
    createPresignedUploadUrlAction,
    file,
    scopeId,
    setCurrentImageUrl,
    t,
    updateImageAction,
}: {
    readonly createDocumentAction: CreateDocumentAction;
    readonly createPresignedUploadUrlAction: CreatePresignedUploadUrlAction;
    readonly file: File;
    readonly scopeId: string;
    readonly setCurrentImageUrl: (value: string) => void;
    readonly t: (key: Keyword) => string;
    readonly updateImageAction: UpdateImageAction;
}): Promise<void> {
    if (
        file.size > DocumentImageMaxSizeBytes ||
        !isAllowedDocumentImageContentType(file.type)
    ) {
        toast.error(t(str.core.userProfile.invalidImage));
        return;
    }

    const toastId = toast.loading(t(str.core.userProfile.imageUploading));

    const sha256Hash = await calculateFileSha256Hash(file);
    const uploadUrlResult = await createPresignedUploadUrlAction({
        contentType: file.type,
        isPrivate: false,
        name: file.name,
        scopeId,
        sha256Hash,
        size: file.size,
    });

    if (!uploadUrlResult.isSuccess) {
        toast.error(
            formValidationService.translateErrorMessageKeyword(
                uploadUrlResult.error.messageKeyword,
                t,
            ),
            {
                id: toastId,
            },
        );
        return;
    }

    const uploadResponse = await fetch(uploadUrlResult.value.uploadUrl, {
        body: file,
        method: "PUT",
    });

    if (!uploadResponse.ok) {
        toast.error(t(str.core.userProfile.updateImageFailed), {
            id: toastId,
        });
        return;
    }

    const createDocumentResult = await createDocumentAction({
        ...uploadUrlResult.value.document,
        uploadValidation: uploadUrlResult.value.uploadValidation,
    });

    if (!createDocumentResult.isSuccess) {
        toast.error(
            formValidationService.translateErrorMessageKeyword(
                createDocumentResult.error.messageKeyword,
                t,
            ),
            {
                id: toastId,
            },
        );
        return;
    }

    const updateImageResult = await updateImageAction({
        documentId: createDocumentResult.value.documentId,
    });

    if (!updateImageResult.isSuccess) {
        toast.error(
            formValidationService.translateErrorMessageKeyword(
                updateImageResult.error.messageKeyword,
                t,
            ),
            {
                id: toastId,
            },
        );
        return;
    }

    setCurrentImageUrl(updateImageResult.value.imageUrl);
    toast.success(t(str.core.userProfile.imageUploaded), {
        id: toastId,
    });
}
