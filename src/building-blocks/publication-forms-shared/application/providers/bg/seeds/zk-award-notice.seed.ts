import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey } from "../../../../domain";

// The complete map of answers the concedent profile owns on the ЗК award notice:
// the grantor's address and contact block. The grantor's name is the
// concession's own and is bound from its basic data (ADR 0038). A blank profile
// field maps to "" so a later profile sync can clear an answer an earlier
// profile value seeded; the initial seed simply skips blanks.
//
// `grantor.type` is deliberately absent, for the reason BGP001 records: a joint
// concession's grantor is the agreement rather than the conducting concedent's
// own type, so re-applying this map on every profile edit would revert such a
// notice to minister or mayor. Here the concession answers the question and the
// field is bound from `concedent.grantorTypeCode` instead.
export function buildZkAwardNoticeConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("grantor.address.settlement")]: clean(organization.cityName),
        [answerKey("grantor.address.nutsCode")]: clean(organization.nutsCode),
        [answerKey("grantor.address.postalCode")]: clean(organization.postCode),
        [answerKey("grantor.address.streetAddress")]: clean(
            organization.streetAddress,
        ),
        [answerKey("grantor.email")]: clean(organization.email),
        [answerKey("grantor.website")]: clean(organization.websiteUrl),
        [answerKey("grantor.phone")]: clean(organization.phoneNumber),
        [answerKey("grantor.fax")]: clean(organization.faxNumber),
    };
}

// Everything else on this notice is either bound to the register — filled and
// locked on every load, save and submit — or the officer's to type, so the
// concedent block is the whole of what a new form starts with. There is no
// statutory constant to seed: unlike the procedure's opening notice, an award
// notice carries no review body and no appeal deadline.
export function buildZkAwardNoticeInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    if (seed.concedentOrganization) {
        const seeded = buildZkAwardNoticeConcedentOrganizationValues(
            seed.concedentOrganization,
        );
        for (const [nodeKey, value] of Object.entries(seeded)) {
            if (value !== "") {
                values[nodeKey as PublicationFormAnswerKey] = value;
            }
        }
    }

    return { values, repeatableInstances: {} };
}

// The answers the app owns for the life of the draft, and therefore the ones the
// editor locks. They are exactly the concedent-managed map: a field a later
// profile edit re-applies must not also be typed into, or the author's answer is
// silently discarded the next time the concedent's profile changes.
export function buildZkAwardNoticeReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return Object.keys(
        buildZkAwardNoticeConcedentOrganizationValues({ name: "" }),
    ) as PublicationFormAnswerKey[];
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
