import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey } from "../../../../domain";

// The statutory fixed values the specification marks auto-generated: под ЗПБ the
// grantor is always the Council of Ministers, the contract is always signed by
// the Minister of Energy, and the subject is the statute's own wording. Seeded
// and locked rather than preset, so the record carries the answers it publishes
// the lot with (docs/adr/forms/zpb-open-concession-lot.md §1, §2.2).
const statutoryConstants: Record<string, string> = {
    grantor: "Министерският съвет",
    "contractSigningAuthority.title": "Министърът на енергетиката",
    concessionSubject:
        "добив на подземни богатства по чл. 2, ал. 1 от Закона за подземните богатства",
};

// The signing authority's address block: prefilled from the concedent profile
// and refreshed by the concedent-updated handler while the form is unpublished.
// A blank profile field maps to "" so a later profile sync can clear an answer
// an earlier profile value seeded; the initial seed simply skips blanks.
export function buildZpbOpenConcessionLotConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("contractSigningAuthority.address.settlement")]: clean(
            organization.cityName,
        ),
        [answerKey("contractSigningAuthority.address.nutsCode")]: clean(
            organization.nutsCode,
        ),
        [answerKey("contractSigningAuthority.address.postalCode")]: clean(
            organization.postCode,
        ),
        [answerKey("contractSigningAuthority.address.streetAddress")]: clean(
            organization.streetAddress,
        ),
        [answerKey("contractSigningAuthority.email")]: clean(
            organization.email,
        ),
        [answerKey("contractSigningAuthority.website")]: clean(
            organization.websiteUrl,
        ),
        [answerKey("contractSigningAuthority.phone")]: clean(
            organization.phoneNumber,
        ),
        [answerKey("contractSigningAuthority.fax")]: clean(
            organization.faxNumber,
        ),
    };
}

export function buildZpbOpenConcessionLotInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const [nodeId, constant] of Object.entries(statutoryConstants)) {
        values[answerKey(nodeId)] = constant;
    }

    if (seed.concedentOrganization) {
        const seeded = buildZpbOpenConcessionLotConcedentOrganizationValues(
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

// The answers the app owns for the life of the draft, and therefore the ones
// the editor locks: the statutory constants and the concedent-managed contact
// block. A field a later profile edit re-applies must not also be typed into,
// or the author's answer is silently discarded the next time the concedent's
// profile changes.
export function buildZpbOpenConcessionLotReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return [
        ...Object.keys(statutoryConstants).map((nodeId) => answerKey(nodeId)),
        ...(Object.keys(
            buildZpbOpenConcessionLotConcedentOrganizationValues({ name: "" }),
        ) as PublicationFormAnswerKey[]),
    ];
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
