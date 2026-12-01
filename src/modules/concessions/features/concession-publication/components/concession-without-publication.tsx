import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";

// A concession the previous registry published only in TED was migrated open
// without an award notice and never gains one: its notice is the uploaded PDF
// among its documents (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
export async function ConcessionWithoutPublication({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const t = await getTranslator();

    return (
        <NkrMessage
            description={str.concessions.publication.migratedNoticeInDocuments}
            variant="info"
        >
            <p>
                <Link
                    href={`/concedent/${organizationId}/concessions/${concessionId}/documents`}
                >
                    {t(str.concessions.management.goToDocuments)}
                </Link>
            </p>
        </NkrMessage>
    );
}
