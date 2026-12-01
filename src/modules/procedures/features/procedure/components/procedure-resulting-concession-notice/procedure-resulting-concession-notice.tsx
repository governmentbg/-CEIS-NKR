"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

// The mirror of the concession's own «from procedure» notice: once a completed
// procedure has produced a concession, the workspace would otherwise end at the
// signed decision with no way on to it. Cites the concession's Lot ID where it
// has one — it is minted on first publish, so a freshly created concession falls
// back to the plain title.
export function ProcedureResultingConcessionNotice({
    organizationId,
    concessionId,
    concessionPublicationNumber,
}: {
    readonly organizationId: string;
    readonly concessionId: string;
    readonly concessionPublicationNumber: string | null;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            action={
                <Link
                    className="font-medium text-sm underline underline-offset-2"
                    href={`/concedent/${organizationId}/concessions/${concessionId}`}
                >
                    {t(str.procedures.resultingConcession.goToConcession)}
                </Link>
            }
            titleText={
                concessionPublicationNumber
                    ? t(str.procedures.resultingConcession.titleWithNumber, {
                          publicationNumber: concessionPublicationNumber,
                      })
                    : t(str.procedures.resultingConcession.title)
            }
        />
    );
}
