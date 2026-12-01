import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { ConcessionPageShell } from "../../concession";
import { getConcessionSubcontracting } from "../application/get-concession-subcontracting/get-concession-subcontracting";
import { getConcessionSubcontractingContract } from "../application/get-concession-subcontracting-contract/get-concession-subcontracting-contract";
import { ConcessionSubcontractingContractForm } from "./concession-subcontracting-contract-form";

const labels = str.concessions.subcontracting.contractForm;

export async function ConcessionSubcontractingContractFormPage({
    concessionId,
    organizationId,
    contractId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
    readonly contractId: string | null;
}) {
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/subcontractors`;

    const [view, t, contract] = await Promise.all([
        getConcessionSubcontracting(concessionId),
        getTranslator(),
        contractId
            ? getConcessionSubcontractingContract(concessionId, contractId)
            : Promise.resolve(null),
    ]);

    if (contractId && !contract) {
        notFound();
    }

    const activityOptions = view.activities.map((activity) => ({
        value: activity.id,
        label: activity.value,
    }));

    return (
        <ConcessionPageShell
            title={contract ? labels.editTitle : labels.newTitle}
        >
            <div className="grid gap-6">
                <Link
                    className="w-fit text-blue-900 text-sm underline underline-offset-4"
                    href={basePath}
                >
                    <IconArrowLeft
                        aria-hidden="true"
                        className="mr-1 inline size-4"
                    />
                    {t(labels.backToList)}
                </Link>
                <ConcessionSubcontractingContractForm
                    activityOptions={activityOptions}
                    basePath={basePath}
                    concessionId={concessionId}
                    contract={
                        contract
                            ? {
                                  id: contract.id,
                                  status: contract.status,
                                  contractNumber: contract.contractNumber,
                                  signedDate: contract.signedDate,
                                  providedToConcedentDate:
                                      contract.providedToConcedentDate,
                                  effectiveDate: contract.effectiveDate,
                                  termInMonths: contract.termInMonths,
                                  subcontractorName: contract.subcontractorName,
                                  subcontractorCountryCode:
                                      contract.subcontractorCountryCode,
                                  subcontractorRegister:
                                      contract.subcontractorRegister,
                                  subcontractorRegistrationNumber:
                                      contract.subcontractorRegistrationNumber,
                                  subcontractorNamedInApplication:
                                      contract.subcontractorNamedInApplication,
                                  activityIds: contract.activityIds,
                              }
                            : null
                    }
                />
            </div>
        </ConcessionPageShell>
    );
}
