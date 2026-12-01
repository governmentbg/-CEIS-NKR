import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormAnswerValue,
} from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared";

// The shortest valid report under every law: each question the seed and the
// bindings leave open answered on the branch that opens nothing further, so a
// test that is not about the form's content can validate and publish. Only an
// unanswered question is filled — a seeded or carried answer is left as it is —
// and the answers of sections the concession's law hides are harmless, since
// validation never reaches them.
const negativeBranchAnswers: Readonly<Record<string, string>> = {
    "concessionaire.name": "Концесионер за отчет ЕООД",
    "concessionaire.registrationId": "ЕИК 205999001",
    "concessionaire.nationality": "BGR",
    "concessionaire.isPublicPrivateCompany": "no",
    "concessionaire.isProjectCompany": "no",
    "concessionaire.changedDuringYear": "no",
    "entryConditions.status": "none",
    "objectTransfer.applicability": "notApplicable",
    "construction.applicable": "notApplicable",
    "services.applicable": "notApplicable",
    "businessActivities.applicable": "notApplicable",
    "mining.performed": "no",
    "mining.notPerformedReason": "Добивът не е започнал.",
    "mineralWater.performed": "no",
    "mineralWater.notPerformedReason": "Добивът не е започнал.",
    "blackSeaCoast.mandatoryActivitiesFulfilled": "yes",
    "blackSeaCoast.beachServicesFulfilled": "yes",
    "investmentProgram.applicability": "notApplicableForConcession",
    "concessionPayment.applicability": "notApplicableForConcession",
    "interest.currentYear.hasDueAmounts": "no",
    "interest.previousYears.hasDueAmounts": "no",
    "penalties.currentYear.hasDueAmounts": "no",
    "penalties.previousYears.hasDueAmounts": "no",
    "guarantees.concessionPayment.exists": "no",
    "guarantees.investment.exists": "no",
    "guarantees.hasOther": "no",
    "otherSecurities.exists": "no",
    "breaches.exists": "no",
    "grantorPayment.applicability": "notApplicableForConcession",
    "financialReport.applicable": "notApplicable",
    "contractAmendment.proposed": "no",
    "exclusionGround.applicable": "notApplicable",
    "termination.terminatedDuringYear": "no",
};

export function buildMinimalExecutionInfoAnswers(
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        { ...answers.values };

    for (const [nodeId, value] of Object.entries(negativeBranchAnswers)) {
        const key = answerKey(nodeId);

        if (values[key] === undefined) {
            values[key] = value;
        }
    }

    return { ...answers, values };
}
