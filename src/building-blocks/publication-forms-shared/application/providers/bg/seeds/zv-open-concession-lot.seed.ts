import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey } from "../../../../domain";

// The one statutory fixed value the specification marks auto-generated: под ЗВ
// the subject is the statute's own wording. Seeded and locked rather than
// preset, so the record carries the answer it publishes the lot with; the
// grantor, the organ title and the ownership type bind from the concedent
// instead (docs/adr/forms/zv-open-concession-lot.md §1, §2.2).
const statutoryConstants: Record<string, string> = {
    concessionSubject: "добив на минерална вода",
};

// The signing authority's address block plus the grantor's municipality name:
// prefilled from the concedent profile and refreshed by the concedent-updated
// handler while the form is unpublished. A blank profile field maps to "" so a
// later profile sync can clear an answer an earlier profile value seeded; the
// initial seed simply skips blanks.
export function buildZvOpenConcessionLotConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("grantor.municipality")]: clean(organization.name),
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

export function buildZvOpenConcessionLotInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const [nodeId, constant] of Object.entries(statutoryConstants)) {
        values[answerKey(nodeId)] = constant;
    }

    if (seed.concedentOrganization) {
        const seeded = buildZvOpenConcessionLotConcedentOrganizationValues(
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
// the editor locks: the statutory constant and the concedent-managed contact
// block. A field a later profile edit re-applies must not also be typed into,
// or the author's answer is silently discarded the next time the concedent's
// profile changes.
export function buildZvOpenConcessionLotReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return [
        ...Object.keys(statutoryConstants).map((nodeId) => answerKey(nodeId)),
        ...(Object.keys(
            buildZvOpenConcessionLotConcedentOrganizationValues({ name: "" }),
        ) as PublicationFormAnswerKey[]),
    ];
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
