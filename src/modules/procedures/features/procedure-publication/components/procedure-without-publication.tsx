import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import type { ProcedurePublicationFormKey } from "../domain/procedure-publication";
import { CreateProcedurePublicationButton } from "./create-procedure-publication-button";

export async function ProcedureWithoutPublication({
    canCreatePublication,
    candidateFormKeys,
    isMigrated,
    organizationId,
    procedureId,
}: {
    readonly canCreatePublication: boolean;
    readonly candidateFormKeys: readonly ProcedurePublicationFormKey[];
    readonly isMigrated: boolean;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    if (canCreatePublication) {
        return (
            <CreateProcedurePublicationButton
                candidateFormKeys={candidateFormKeys}
                organizationId={organizationId}
                procedureId={procedureId}
            />
        );
    }

    if (!isMigrated) {
        return null;
    }

    const t = await getTranslator();

    return (
        <NkrMessage
            description={str.procedures.publication.migratedNoticeInDocuments}
            variant="info"
        >
            <p>
                <Link
                    href={`/concedent/${organizationId}/procedures/${procedureId}/documents`}
                >
                    {t(str.procedures.management.goToDocuments)}
                </Link>
            </p>
        </NkrMessage>
    );
}
