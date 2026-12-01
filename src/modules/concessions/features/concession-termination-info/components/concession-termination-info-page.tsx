import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { ConcessionPageShell, getConcession } from "../../concession";
import { getConcessionTerminationInfoView } from "../application/get-concession-termination-info-view/get-concession-termination-info-view";
import { isTerminationInfoAvailable } from "../application/is-termination-info-available";
import { ConcessionTerminationInfoSteps } from "./concession-termination-info-steps";
import { CreateConcessionTerminationInfoButton } from "./create-concession-termination-info-button";

const terminationInfo = str.concessions.terminationInfo;

export async function ConcessionTerminationInfoPage({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const [concession, t] = await Promise.all([
        getConcession(concessionId),
        getTranslator(),
    ]);

    if (
        concession?.concedentOrganizationId !== organizationId ||
        !isTerminationInfoAvailable({
            law: concession.law,
            status: concession.status,
            isAmendment: concession.isAmendment,
        })
    ) {
        notFound();
    }

    const view = await getConcessionTerminationInfoView(concession);

    return (
        <ConcessionPageShell title={terminationInfo.title}>
            {view.terminationInfo ? (
                <ConcessionTerminationInfoSteps
                    concessionSummary={view.concessionSummary}
                    documents={view.documents}
                    signatureTitle={view.signatureTitle}
                    terminationInfo={view.terminationInfo}
                />
            ) : (
                <div className="grid gap-4 justify-items-start">
                    <p className="text-muted-foreground text-sm">
                        {t(terminationInfo.empty.description)}
                    </p>
                    <CreateConcessionTerminationInfoButton
                        concessionId={concessionId}
                    />
                </div>
            )}
        </ConcessionPageShell>
    );
}
