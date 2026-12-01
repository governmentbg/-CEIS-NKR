"use client";

import { useState, useTransition } from "react";

import {
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { NameHistoryTimelineEntry } from "@/building-blocks/domain/name-history";
import {
    districts,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrNameHistoryDialog } from "@/components/dialogs/nkr-name-history-dialog";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { Button } from "@/components/ui/button";
import { updateConcedentAction } from "../../application/update-concedent/update-concedent.action";
import { updateConcedentAsAdminAction } from "../../application/update-concedent-as-admin/update-concedent-as-admin.action";
import { ConcedentNameMaxLength } from "../../domain/concedent";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import type { ConcedentContactDetailsReadModel } from "../../infrastructure/models/concedent-read-models";
import { AddressFields } from "./address-fields-client";
import {
    type AddressValue,
    getMissingRequiredAddressIssues,
    remapContactDetailsIssuePaths,
    toAddressValue,
    toContactItem,
} from "./address-value";

const concedentTypeKeywords: Record<ConcedentType, Keyword> = {
    state: str.core.concedents.types.state,
    municipal: str.core.concedents.types.municipal,
};

export type ConcedentProfileFormProps = {
    readonly concedentId: string;
    readonly concedentType: ConcedentType;
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concedentNameHistory: readonly NameHistoryTimelineEntry[];
    readonly organizationNameHistory: readonly NameHistoryTimelineEntry[];
    readonly concedentContact: ConcedentContactDetailsReadModel | null;
    readonly serviceContact: ConcedentContactDetailsReadModel | null;
    readonly canManageNames: boolean;
    readonly canManageAddresses: boolean;
    readonly variant: "admin" | "concedent";
    readonly tabs?: React.ReactNode;
};

export function ConcedentProfileFormClient({
    concedentId,
    concedentType,
    organizationName,
    concedentName,
    concedentNameHistory,
    organizationNameHistory,
    concedentContact,
    serviceContact,
    canManageNames,
    canManageAddresses,
    variant,
    tabs,
}: ConcedentProfileFormProps) {
    const t = useTranslator();
    const locale = useLocale();

    const canManage = canManageNames || canManageAddresses;
    const [isEditing, setIsEditing] = useState(false);
    // Mounting the edit form builds the location comboboxes (hundreds of
    // options), which is heavy enough to block the click. Switching into edit
    // mode in a transition keeps the click handler responsive.
    const [, startEditTransition] = useTransition();
    const [showCopyConfirm, setShowCopyConfirm] = useState(false);

    const [isDirty, setIsDirty] = useState(false);
    const [names, setNames] = useState({ organizationName, concedentName });
    const [concedentValues, setConcedentValues] = useState<AddressValue>(() =>
        toAddressValue(concedentContact),
    );
    const [serviceValues, setServiceValues] = useState<AddressValue>(() =>
        toAddressValue(serviceContact),
    );

    const { isPending, reset, formProps } = useFormAction<unknown>({
        action: () => {
            // Surface empty required fields inline before hitting the server.
            // The issue paths are the form-field names, so the inputs render the
            // errors directly; the server remains the source of truth for
            // format checks and is the safety net if this is bypassed.
            const issues = [
                ...getMissingRequiredAddressIssues(
                    "concedent",
                    concedentValues,
                    false,
                ),
                ...getMissingRequiredAddressIssues(
                    "service",
                    serviceValues,
                    true,
                ),
            ];

            if (issues.length > 0) {
                return Promise.resolve(
                    failure({
                        kind: failureKind.validation,
                        messageKeyword: str.core.validation.required,
                        issues,
                    }),
                );
            }

            const contactDetails = [
                toContactItem(
                    ConcedentContactDetailsType.Concedent,
                    concedentValues,
                ),
                toContactItem(
                    ConcedentContactDetailsType.Service,
                    serviceValues,
                ),
            ];

            const action: Promise<Result> =
                variant === "admin"
                    ? updateConcedentAsAdminAction({
                          concedentId,
                          organizationName: names.organizationName,
                          concedentName: names.concedentName,
                          contactDetails,
                      })
                    : updateConcedentAction({ concedentId, contactDetails });

            // The server reports contact-details errors with array paths
            // (`contactDetails.0.email`); rewrite them to the `${prefix}.${field}`
            // field names so the inline errors render instead of vanishing.
            return action.then((result) =>
                result.isSuccess
                    ? result
                    : failure(remapContactDetailsIssuePaths(result.error)),
            );
        },
        successMessage: str.core.concedents.profile.saved,
        onSuccessAction: () => {
            reset();
            setIsDirty(false);
            setIsEditing(false);
        },
    });

    const {
        isDialogOpen: showUnsavedChanges,
        guard: guardDiscard,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty: isEditing && isDirty });

    // Wrapping the setters keeps the dirty flag in sync without duplicating it
    // at every change site.
    const editNames: typeof setNames = (update) => {
        setIsDirty(true);
        setNames(update);
    };
    const editConcedentValues: typeof setConcedentValues = (update) => {
        setIsDirty(true);
        setConcedentValues(update);
    };
    const editServiceValues: typeof setServiceValues = (update) => {
        setIsDirty(true);
        setServiceValues(update);
    };

    // Discards in-progress edits by restoring the originally loaded values and
    // clearing any validation errors left from the last submit.
    function cancel() {
        reset();
        setIsDirty(false);
        setNames({ organizationName, concedentName });
        setConcedentValues(toAddressValue(concedentContact));
        setServiceValues(toAddressValue(serviceContact));
        setIsEditing(false);
    }

    // Copies every address field of the concedent section into the service
    // section, but keeps the service-only `serviceName` intact.
    function copyConcedentAddressToService() {
        editServiceValues({
            ...concedentValues,
            serviceName: serviceValues.serviceName,
        });
        setShowCopyConfirm(false);
    }

    // The admin reaches this page from the concedents list, so a breadcrumb
    // back to it makes sense. For the concedent it is a top-level nav item, so
    // no breadcrumb is shown.
    const breadcrumbs =
        variant === "admin"
            ? [
                  {
                      label: str.core.workspaces.navigation.concedents,
                      href: "/admin/concedents",
                  },
                  { text: concedentName },
              ]
            : undefined;

    return (
        <PrivatePageLayout
            titleKeyword={str.core.concedents.profile.title}
            breadcrumbs={breadcrumbs}
            action={
                !isEditing && canManage ? (
                    <Button
                        color="orange"
                        onClick={() =>
                            startEditTransition(() => setIsEditing(true))
                        }
                    >
                        {t(str.core.concedents.profile.edit)}
                    </Button>
                ) : null
            }
        >
            {tabs}
            <NkrForm className="grid gap-8" {...formProps}>
                <ProfileSection
                    title={t(str.core.concedents.profile.coreSectionTitle)}
                >
                    <FieldRow
                        label={t(str.core.concedents.profile.concedentType)}
                        value={t(concedentTypeKeywords[concedentType])}
                    />
                    <NameField
                        editing={isEditing}
                        label={t(str.core.concedents.profile.concedentName)}
                        name="concedentName"
                        value={names.concedentName}
                        characterLimit={ConcedentNameMaxLength}
                        readOnly={!canManageNames}
                        historyDialog={
                            <NkrNameHistoryDialog
                                entries={concedentNameHistory}
                                titleKeyword={
                                    str.core.concedents.nameHistory
                                        .concedentNameTitle
                                }
                            />
                        }
                        onChange={(concedent) =>
                            editNames((prev) => ({
                                ...prev,
                                concedentName: concedent,
                            }))
                        }
                    />
                    <NameField
                        editing={isEditing}
                        label={t(str.core.concedents.profile.organizationName)}
                        name="organizationName"
                        value={names.organizationName}
                        characterLimit={ConcedentNameMaxLength}
                        readOnly={!canManageNames}
                        historyDialog={
                            <NkrNameHistoryDialog
                                entries={organizationNameHistory}
                                titleKeyword={
                                    str.core.concedents.nameHistory
                                        .organizationNameTitle
                                }
                            />
                        }
                        onChange={(organization) =>
                            editNames((prev) => ({
                                ...prev,
                                organizationName: organization,
                            }))
                        }
                    />
                </ProfileSection>

                <ProfileSection
                    title={t(str.core.concedents.profile.concedentAddressTitle)}
                >
                    {isEditing ? (
                        <AddressFields
                            prefix="concedent"
                            value={concedentValues}
                            onChangeAction={editConcedentValues}
                            readOnly={!canManageAddresses}
                            resultError={formProps.error}
                        />
                    ) : (
                        <AddressView value={concedentValues} locale={locale} />
                    )}
                </ProfileSection>

                <ProfileSection
                    title={t(str.core.concedents.profile.serviceAddressTitle)}
                    action={
                        isEditing && canManageAddresses ? (
                            <Button
                                emphasis="secondary"
                                onClick={() => setShowCopyConfirm(true)}
                                type="button"
                            >
                                {t(str.core.concedents.profile.copyAddress)}
                            </Button>
                        ) : null
                    }
                >
                    {isEditing ? (
                        <AddressFields
                            prefix="service"
                            value={serviceValues}
                            onChangeAction={editServiceValues}
                            readOnly={!canManageAddresses}
                            includeServiceName
                            resultError={formProps.error}
                        />
                    ) : (
                        <AddressView
                            value={serviceValues}
                            locale={locale}
                            includeServiceName
                        />
                    )}
                </ProfileSection>

                {isEditing ? (
                    <div className="flex flex-wrap gap-2">
                        {canManageAddresses ? (
                            <Button
                                color="orange"
                                disabled={isPending}
                                type="submit"
                            >
                                {isPending
                                    ? t(str.core.concedents.profile.saving)
                                    : t(str.core.concedents.profile.save)}
                            </Button>
                        ) : null}
                        <Button
                            emphasis="secondary"
                            disabled={isPending}
                            onClick={() => guardDiscard(cancel)}
                            type="button"
                        >
                            {t(str.core.concedents.profile.cancel)}
                        </Button>
                    </div>
                ) : null}
            </NkrForm>

            <NkrConfirmationDialog
                open={showCopyConfirm}
                onOpenChangeAction={setShowCopyConfirm}
                title={str.core.concedents.profile.copyAddressConfirmTitle}
                keywords={[str.core.concedents.profile.copyAddressConfirmBody]}
                confirm={{
                    labelKeyword:
                        str.core.concedents.profile.copyAddressConfirm,
                    onClick: copyConcedentAddressToService,
                }}
            />

            <NkrUnsavedChangesDialog
                open={showUnsavedChanges}
                onKeepEditingAction={keepEditing}
                onDiscardAction={confirmDiscard}
            />
        </PrivatePageLayout>
    );
}

function ProfileSection({
    title,
    action,
    children,
}: {
    readonly title: string;
    readonly action?: React.ReactNode;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid gap-y-6 gap-x-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 flex-wrap">
                <h2 className="font-bold">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}

// A core-data name field: plain text in view mode, an editable input in edit
// mode (still read-only when the user lacks the names permission).
function NameField({
    editing,
    label,
    name,
    value,
    characterLimit,
    readOnly,
    historyDialog,
    onChange,
}: {
    readonly editing: boolean;
    readonly label: string;
    readonly name: string;
    readonly value: string;
    readonly characterLimit: number;
    readonly readOnly: boolean;
    readonly historyDialog?: React.ReactNode;
    readonly onChange: (value: string) => void;
}) {
    if (!editing || readOnly) {
        return (
            <FieldRow
                label={label}
                value={value}
                historyDialog={historyDialog}
            />
        );
    }

    return (
        <NkrTextInput
            className="max-w-lg"
            label={label}
            name={name}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            characterLimit={characterLimit}
        />
    );
}

function FieldRow({
    label,
    value,
    historyDialog,
}: {
    readonly label: string;
    readonly value: string;
    readonly historyDialog?: React.ReactNode;
}) {
    const t = useTranslator();

    return (
        <div className="grid gap-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-blue-500">
                {label}
                {historyDialog}
            </span>
            <span className="text-sm font-bold">
                {value || t(str.core.concedents.profile.emptyValue)}
            </span>
        </div>
    );
}

// Read-only rendering of an address section, resolving nomenclature ids to
// their locale-specific display names.
function AddressView({
    value,
    locale,
    includeServiceName = false,
}: {
    readonly value: AddressValue;
    readonly locale: CultureType;
    readonly includeServiceName?: boolean;
}) {
    const t = useTranslator();

    const name = (
        item: { readonly name: string; readonly nameEn: string } | undefined,
    ): string => {
        if (!item) {
            return "";
        }

        return locale === "en" ? item.nameEn : item.name;
    };

    // The NUTS code itself (the id) is shown before the name, matching the
    // combobox option/selected-value formatting.
    const nutsCode = nutsCodes.getById(value.nutsCode);
    const nutsCodeLabel = nutsCode ? `${nutsCode.id} — ${name(nutsCode)}` : "";

    return (
        <div className="grid gap-y-6 gap-x-4 sm:grid-cols-2">
            <FieldRow
                label={t(str.core.concedents.profile.district)}
                value={name(districts.getById(value.districtId))}
            />
            <FieldRow
                label={t(str.core.concedents.profile.municipality)}
                value={name(municipalities.getById(value.municipalityId))}
            />
            <FieldRow
                label={t(str.core.concedents.profile.settlement)}
                value={name(settlements.getById(value.settlementId))}
            />
            <FieldRow
                label={t(str.core.concedents.profile.nutsCode)}
                value={nutsCodeLabel}
            />
            <FieldRow
                label={t(str.core.concedents.profile.postCode)}
                value={value.postCode}
            />
            <FieldRow
                label={t(str.core.concedents.profile.email)}
                value={value.email}
            />
            <FieldRow
                label={t(str.core.concedents.profile.phoneNumber)}
                value={value.phoneNumber}
            />
            <FieldRow
                label={t(str.core.concedents.profile.faxNumber)}
                value={value.faxNumber}
            />
            <FieldRow
                label={t(str.core.concedents.profile.websiteUrl)}
                value={value.websiteUrl}
            />
            {includeServiceName && (
                <FieldRow
                    label={t(str.core.concedents.profile.serviceName)}
                    value={value.serviceName}
                />
            )}
            <div className="sm:col-span-2">
                <FieldRow
                    label={t(str.core.concedents.profile.address)}
                    value={value.address}
                />
            </div>
        </div>
    );
}
