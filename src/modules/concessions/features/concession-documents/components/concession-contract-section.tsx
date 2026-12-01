import { getTranslator, str } from "@/building-blocks/application/localization";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { NkrMessage } from "@/components/common/nkr-message";
import type { ConcessionDocumentListItem } from "../infrastructure/concession-document-read-only-repository";
import { ConcessionDocumentCard } from "./concession-document-card";
import { canDeleteConcessionDocument } from "./concession-document-grouping";

// The contract is the only artifact the register exists to record, so it gets a
// section of its own above everything else and an empty state that says it is
// missing rather than showing nothing at all. It is never deletable: required
// under every law and held to one row, it is revised through new versions.
//
// Its annexes sit under it rather than among the remaining documents — an annex
// amends the contract, and reading the two apart tells the operator less than
// reading them together.
export async function ConcessionContractSection({
    concessionId,
    law,
    contractDocument,
    annexDocuments,
    canManage,
}: {
    readonly concessionId: string;
    readonly law: ConcessionLaw;
    readonly contractDocument: ConcessionDocumentListItem | null;
    readonly annexDocuments: readonly ConcessionDocumentListItem[];
    readonly canManage: boolean;
}) {
    const t = await getTranslator();

    return (
        <section className="flex flex-col gap-3">
            <h2 className="font-medium text-foreground text-base">
                {t(str.concessions.documents.contractSection.title)}
                <span aria-hidden="true" className="text-destructive">
                    {" *"}
                </span>
            </h2>

            {contractDocument ? (
                <ConcessionDocumentCard
                    canDelete={false}
                    canManage={canManage}
                    concessionId={concessionId}
                    document={contractDocument}
                />
            ) : (
                <NkrMessage
                    description={
                        str.concessions.documents.contractSection.empty
                    }
                    variant="warning"
                />
            )}

            {annexDocuments.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h3 className="font-medium text-muted-foreground text-sm">
                        {t(str.concessions.documents.contractSection.annexes)}
                    </h3>
                    {annexDocuments.map((document) => (
                        <ConcessionDocumentCard
                            canDelete={canDeleteConcessionDocument(
                                law,
                                document,
                                annexDocuments,
                            )}
                            canManage={canManage}
                            concessionId={concessionId}
                            document={document}
                            key={document.id}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
