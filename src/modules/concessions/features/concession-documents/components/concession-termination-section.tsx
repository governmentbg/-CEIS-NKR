import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { NkrMessage } from "@/components/common/nkr-message";
import { ConcessionDocumentCard } from "./concession-document-card";
import {
    type ConcessionDocumentGroupSection,
    canDeleteConcessionDocument,
    getConcessionDocumentGroupLabel,
} from "./concession-document-grouping";
import { getConcessionDocumentTypeLabel } from "./concession-document-type-labels";

// The documents that evidence a concession contract ending. The section is
// handed the termination group the grouping already resolved, and that group
// exists only once one of the three types holds a document — so a concession
// with nothing attached shows no termination section, and the operator attaches
// the first document through the upload dialog, which offers exactly these three
// types while the concession is in force.
//
// Ending the concession itself happens on the management page; while the
// documents are manageable, which is exactly when that page's terminate card is
// executable, the section points there in place of the button it used to hold.
//
// A terminated concession keeps the section, read-only: those documents are the
// record of why it ended.
export async function ConcessionTerminationSection({
    concessionId,
    law,
    organizationId,
    section,
    canManage,
}: {
    readonly concessionId: string;
    readonly law: ConcessionLaw;
    readonly organizationId: string;
    readonly section: ConcessionDocumentGroupSection;
    readonly canManage: boolean;
}) {
    const t = await getTranslator();

    return (
        <section className="flex flex-col gap-4">
            <h2 className="font-medium text-foreground text-base">
                {t(getConcessionDocumentGroupLabel(section.group))}
            </h2>

            {section.blocks.map((block) => (
                <div className="flex flex-col gap-2" key={block.type}>
                    <h3 className="text-foreground text-sm">
                        {t(getConcessionDocumentTypeLabel(block.type))}
                    </h3>

                    <div className="flex flex-col gap-2">
                        {block.documents.map((document) => (
                            <ConcessionDocumentCard
                                canDelete={canDeleteConcessionDocument(
                                    law,
                                    document,
                                    block.documents,
                                )}
                                canManage={canManage}
                                concessionId={concessionId}
                                document={document}
                                key={document.id}
                            />
                        ))}
                    </div>
                </div>
            ))}

            {canManage && (
                <NkrMessage
                    description={str.concessions.management.pointerTerminate}
                    variant="info"
                >
                    <p>
                        <Link
                            href={`/concedent/${organizationId}/concessions/${concessionId}/management`}
                        >
                            {t(str.concessions.management.pointerLink)}
                        </Link>
                    </p>
                </NkrMessage>
            )}
        </section>
    );
}
