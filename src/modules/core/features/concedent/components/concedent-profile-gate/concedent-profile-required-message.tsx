"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

export function ConcedentProfileRequiredMessage({
    canEditProfile,
    organizationId,
    showTitle,
}: {
    readonly canEditProfile: boolean;
    readonly organizationId: string;
    readonly showTitle: boolean;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            title={
                showTitle ? str.core.concedents.profileGate.title : undefined
            }
            variant="warning"
        >
            <span className="flex flex-wrap items-center gap-x-2">
                {t(str.core.concedents.profileGate.description)}
                <ProfileAction
                    canEditProfile={canEditProfile}
                    organizationId={organizationId}
                />
            </span>
        </NkrMessage>
    );
}

function ProfileAction({
    canEditProfile,
    organizationId,
}: {
    readonly canEditProfile: boolean;
    readonly organizationId: string;
}) {
    const t = useTranslator();

    if (!canEditProfile) {
        return t(str.core.concedents.profileGate.contactAdministrator);
    }

    return (
        <Link
            className="font-medium underline underline-offset-2"
            href={`/concedent/${organizationId}/concedent-profile`}
        >
            {t(str.core.concedents.profileGate.goToProfile)}
        </Link>
    );
}
