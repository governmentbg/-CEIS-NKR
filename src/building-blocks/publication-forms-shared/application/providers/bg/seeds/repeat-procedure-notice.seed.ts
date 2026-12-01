import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormCorrigendumSeedData,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey } from "../../../../domain";
import {
    buildAdditionalInformationOfficeAddressValues,
    buildConcedentBlockOrganizationValues,
    reviewBodyConstants,
} from "./shared/concedent-block.seed";

// The repeat notice's own appeal sentence (Раздел VII, т. 7.3): the two ten-day
// periods only a repeat runs, one from this notice's publication in НКР and one
// from the notification of the decision in т. 4.1. Seeded and locked like the
// review body, because it is the specification's text rather than the author's.
const appealDeadlineInfo = `Жалба се подава в 10-дневен срок от датата на:
– публикуване на обявлението за провеждане на повторна процедура в НКР – от заинтересованите лица;
– уведомяване за решението за прекратяване на процедурата по т. 4.1 – от заинтересованите кандидати и участници в прекратената процедура.`;

const appealConstants: Readonly<Record<string, string>> = {
    ...reviewBodyConstants,
    "appeals.deadlineInfo": appealDeadlineInfo,
};

// bgp001's managed grantor block. The grantor's name is bound from the
// procedure's basic data (ADR 0038).
export function buildRepeatProcedureNoticeConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return buildConcedentBlockOrganizationValues(organization);
}

// Everything about the terminated procedure and the repeat is bound and
// re-resolved on every save, so a new notice starts from the concedent block
// and the statutory constants alone.
export function buildRepeatProcedureNoticeInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const [nodeId, constant] of Object.entries(appealConstants)) {
        values[answerKey(nodeId)] = constant;
    }

    if (seed.concedentOrganization) {
        const seeded: Record<PublicationFormAnswerKey, string> = {
            ...buildRepeatProcedureNoticeConcedentOrganizationValues(
                seed.concedentOrganization,
            ),
            ...buildAdditionalInformationOfficeAddressValues(
                seed.concedentOrganization,
            ),
        };
        for (const [nodeKey, value] of Object.entries(seeded)) {
            if (value !== "") {
                values[nodeKey as PublicationFormAnswerKey] = value;
            }
        }
    }

    return { values, repeatableInstances: {} };
}

// A correction of the repeat notice is the whole notice again with the
// reference to the publication it corrects in the hidden change block, as
// bgp001's corrigendum is (docs/adr/0011-bulgarian-procedure-corrigendum.md).
export function buildRepeatProcedureNoticeCorrigendumChangeAnswers(
    corrigendum: PublicationFormCorrigendumSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("change.correctedNoticeVersionIdentifier")]:
            corrigendum.changedNoticeVersionIdentifier,
    };
}

// What the concedent profile keeps refreshed, the review body and the appeal
// text; the additional-information office's address stays editable.
export function buildRepeatProcedureNoticeReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const managedKeys = [
        ...Object.keys(
            buildRepeatProcedureNoticeConcedentOrganizationValues({ name: "" }),
        ),
        ...Object.keys(appealConstants).map((nodeId) => answerKey(nodeId)),
    ] as PublicationFormAnswerKey[];

    return [...new Set(managedKeys)];
}
