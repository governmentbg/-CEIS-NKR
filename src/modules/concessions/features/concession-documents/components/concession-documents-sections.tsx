import { getTranslator, str } from "@/building-blocks/application/localization";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { NkrMessage } from "@/components/common/nkr-message";
import type { ConcessionDocumentType } from "../domain/concession-document-type";
import { ConcessionDocumentCard } from "./concession-document-card";
import {
    type ConcessionDocumentGroupSection,
    canDeleteConcessionDocument,
    getConcessionDocumentGroupLabel,
} from "./concession-document-grouping";
import { getConcessionDocumentTypeLabel } from "./concession-document-type-labels";

// The registry groups only: the termination group has a section of its own, as
// the contract does, because it is the one group with its own editing window.
export async function ConcessionDocumentsSections({
    concessionId,
    law,
    groups,
    canManageType,
    isAmendment,
}: {
    readonly concessionId: string;
    readonly law: ConcessionLaw;
    readonly groups: readonly ConcessionDocumentGroupSection[];
    readonly canManageType: (type: ConcessionDocumentType) => boolean;
    readonly isAmendment: boolean;
}) {
    const t = await getTranslator();

    return (
        <section className="flex flex-col gap-4">
            <h2 className="font-medium text-foreground text-base">
                {t(str.concessions.documents.otherSection.title)}
            </h2>

            {groups.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t(str.concessions.documents.otherSection.empty)}
                </p>
            ) : (
                groups.map((group) => (
                    <div className="flex flex-col gap-3" key={group.group}>
                        <h3 className="font-medium text-muted-foreground text-sm">
                            {t(getConcessionDocumentGroupLabel(group.group))}
                        </h3>

                        {group.blocks.map((block) => (
                            <div
                                className="flex flex-col gap-2"
                                key={block.type}
                            >
                                <h4 className="text-foreground text-sm">
                                    {t(
                                        getConcessionDocumentTypeLabel(
                                            block.type,
                                        ),
                                    )}
                                    {block.isRequired && (
                                        <span
                                            aria-hidden="true"
                                            className="text-destructive"
                                        >
                                            {" *"}
                                        </span>
                                    )}
                                </h4>

                                {block.isMissingRequiredDocument && (
                                    <NkrMessage
                                        description={
                                            block.documents.length === 0
                                                ? str.concessions.documents
                                                      .requiredMissing
                                                : str.concessions.documents
                                                      .amendmentRequiredMissing
                                        }
                                        variant="warning"
                                    />
                                )}

                                {block.documents.length > 0 && (
                                    <div className="flex flex-col gap-2">
                                        {block.documents.map((document) => (
                                            <ConcessionDocumentCard
                                                canDelete={canDeleteConcessionDocument(
                                                    law,
                                                    document,
                                                    block.documents,
                                                    isAmendment,
                                                )}
                                                canManage={canManageType(
                                                    block.type,
                                                )}
                                                concessionId={concessionId}
                                                document={document}
                                                key={document.id}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ))
            )}
        </section>
    );
}
