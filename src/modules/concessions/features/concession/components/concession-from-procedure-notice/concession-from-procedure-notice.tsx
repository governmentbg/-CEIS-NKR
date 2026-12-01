"use client";

import Link from "next/link";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

// States that the concession was produced by a completed procedure and links to
// the file it came from. Both the citation and the link read the columns
// snapshotted at creation — the concession never joins back to the procedure to
// display its own data, so a procedure that was never published has no Lot ID to
// cite and falls back to the plain title.
//
// Title and link only, on one row: the notice is standing chrome on every
// procedure-born concession, so it earns a single line rather than a paragraph
// restating what the read-only fields below already show.
export function ConcessionFromProcedureNotice({
    organizationId,
    procedureId,
    procedurePublicationNumber,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly procedurePublicationNumber: string | null;
}) {
    const t = useTranslator();

    return (
        <NkrMessage
            action={
                <Link
                    className="font-medium text-sm underline underline-offset-2"
                    href={`/concedent/${organizationId}/procedures/${procedureId}`}
                >
                    {t(str.concessions.detail.fromProcedure.goToProcedure)}
                </Link>
            }
            titleText={
                procedurePublicationNumber
                    ? t(str.concessions.detail.fromProcedure.titleWithNumber, {
                          publicationNumber: procedurePublicationNumber,
                      })
                    : t(str.concessions.detail.fromProcedure.title)
            }
        />
    );
}
