import { str } from "@/building-blocks/application/localization";
import { ConcessionPageShell } from "../../concession";
import { getConcessionSubcontracting } from "../application/get-concession-subcontracting/get-concession-subcontracting";
import { ConcessionSubcontractingContractsList } from "./concession-subcontracting-contracts-list";
import { ConcessionSubcontractingInfoForm } from "./concession-subcontracting-info-form";

export async function ConcessionSubcontractingPage({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const view = await getConcessionSubcontracting(concessionId);
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/subcontractors`;

    return (
        <ConcessionPageShell title={str.concessions.subcontracting.title}>
            <div className="grid gap-8">
                <section className="rounded-lg border border-border p-6">
                    <ConcessionSubcontractingInfoForm
                        activities={view.activities}
                        applicationSpecifiesNamedSubcontractors={
                            view.applicationSpecifiesNamedSubcontractors
                        }
                        concessionId={concessionId}
                        conditionsOnSubcontracting={
                            view.conditionsOnSubcontracting
                        }
                        participantDeclaredSubcontractorsInApplication={
                            view.participantDeclaredSubcontractorsInApplication
                        }
                        subcontractedSharePercentage={
                            view.subcontractedSharePercentage
                        }
                    />
                </section>
                <section className="rounded-lg border border-border p-6">
                    <ConcessionSubcontractingContractsList
                        basePath={basePath}
                        contracts={view.contracts}
                    />
                </section>
            </div>
        </ConcessionPageShell>
    );
}
