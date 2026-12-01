import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import type { ProcedureDocumentListItem } from "../infrastructure/procedure-document-read-only-repository";
import { ProcedureDocumentCard } from "./procedure-document-card";
import {
    canDeleteProcedureDocument,
    toProcedureDocumentSections,
} from "./procedure-document-grouping";
import { getProcedureDocumentTypeLabel } from "./procedure-document-type-labels";

export async function ProcedureDocumentsSections({
    procedureId,
    documents,
    canManage,
}: {
    readonly procedureId: string;
    readonly documents: readonly ProcedureDocumentListItem[];
    readonly canManage: boolean;
}) {
    const t = await getTranslator();
    const sections = toProcedureDocumentSections(documents);

    return (
        <div className="flex flex-col gap-6">
            {sections.map((section) => (
                <section className="flex flex-col gap-2" key={section.type}>
                    <h2 className="font-medium text-foreground text-base">
                        {t(getProcedureDocumentTypeLabel(section.type))}
                        {section.isRequired && (
                            <span
                                aria-hidden="true"
                                className="text-destructive"
                            >
                                {" *"}
                            </span>
                        )}
                    </h2>

                    {section.documents.length === 0 ? (
                        <NkrMessage
                            description={
                                str.procedures.documents.requiredMissing
                            }
                            variant="warning"
                        />
                    ) : (
                        <div className="flex flex-col gap-2">
                            {section.documents.map((document) => (
                                <ProcedureDocumentCard
                                    canDelete={canDeleteProcedureDocument(
                                        document,
                                        section.documents,
                                    )}
                                    canManage={canManage}
                                    document={document}
                                    key={document.id}
                                    procedureId={procedureId}
                                />
                            ))}
                        </div>
                    )}
                </section>
            ))}
        </div>
    );
}
