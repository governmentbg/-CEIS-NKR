"use client";

import Link from "next/link";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

// Shown on a decision page once the decision is signed and the status change it
// enables is still possible: the button lives on the management page, and this
// is the moment a user would look for it.
export function ProcedureManagementPointer({
    descriptionKeyword,
    organizationId,
    procedureId,
}: {
    readonly descriptionKeyword: Keyword;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();

    return (
        <NkrMessage description={descriptionKeyword} variant="info">
            <p>
                <Link
                    href={`/concedent/${organizationId}/procedures/${procedureId}/management`}
                >
                    {t(str.procedures.management.pointerLink)}
                </Link>
            </p>
        </NkrMessage>
    );
}
