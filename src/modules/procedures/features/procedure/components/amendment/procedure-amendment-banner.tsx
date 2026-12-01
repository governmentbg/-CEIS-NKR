"use client";

import Link from "next/link";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

function AmendmentBanner({
    messageKeyword,
    linkKeyword,
    href,
}: {
    readonly messageKeyword: Keyword;
    readonly linkKeyword: Keyword;
    readonly href: string;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            className="border-orange-200 bg-orange-100 text-blue-900 *:data-[slot=alert-description]:text-blue-900"
            variant="warning"
        >
            <span className="flex flex-wrap items-center gap-x-2">
                {t(messageKeyword)}
                <Link
                    className="font-medium underline underline-offset-2"
                    href={href}
                >
                    {t(linkKeyword)}
                </Link>
            </span>
        </NkrMessage>
    );
}

// Marks the reused draft screens as belonging to an amendment so they cannot be
// mistaken for the live procedure, naming the original it will apply back to and
// linking to it so the published procedure stays one click away.
export function ProcedureAmendmentBanner({
    organizationId,
    originalProcedureId,
}: {
    readonly organizationId: string;
    readonly originalProcedureId: string;
}) {
    return (
        <AmendmentBanner
            href={`/concedent/${organizationId}/procedures/${originalProcedureId}`}
            linkKeyword={str.procedures.amendment.goToOriginal}
            messageKeyword={str.procedures.amendment.banner}
        />
    );
}

// Tells the published procedure that a draft amendment of it exists and links to
// it, so the amendment stays reachable from the original.
export function ProcedureExistingAmendmentBanner({
    organizationId,
    amendmentId,
}: {
    readonly organizationId: string;
    readonly amendmentId: string;
}) {
    return (
        <AmendmentBanner
            href={`/concedent/${organizationId}/procedures/${amendmentId}`}
            linkKeyword={str.procedures.amendment.goToDraft}
            messageKeyword={str.procedures.amendment.existingBanner}
        />
    );
}
