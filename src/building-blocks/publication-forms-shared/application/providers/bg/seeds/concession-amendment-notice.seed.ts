import type {
    ConcedentOrganizationSeedData,
    ConcessionIdentificationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey, repeatableInstanceKey } from "../../../../domain";

const rootInstancePath = "0";

// The complete map of answers the concedent profile owns on the amendment
// notice: the grantor's address and contact block, identical to the two award
// notices' because the three forms ask the same administrative question. The
// grantor's name is bound from the amendment copy's basic data (ADR 0038). A blank profile field maps to "" so a later profile sync can clear
// an answer an earlier profile value seeded; the initial seed simply skips
// blanks.
//
// `grantor.type` is deliberately absent, for the reason the award notices
// record: a joint concession's grantor is the agreement rather than the
// conducting concedent's own type, so re-applying this map on every profile edit
// would revert such a notice to minister or mayor. The concession answers that
// question and the field is bound from `concedent.grantorTypeCode` instead.
export function buildConcessionAmendmentNoticeConcedentOrganizationValues(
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

// Everything else on this notice is either bound to the register — the
// concession's own data, the pre-amendment values read through the amendment's
// original, and the change table derived from the two — or the officer's to
// type. So the concedent block is what a new form starts with, plus, under a
// law whose basic data no longer identifies the concession, the identification
// the earlier notices stated.
export function buildConcessionAmendmentNoticeInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};
    const repeatableInstances: Record<string, number> = {};

    if (seed.concedentOrganization) {
        const seeded =
            buildConcessionAmendmentNoticeConcedentOrganizationValues(
                seed.concedentOrganization,
            );
        for (const [nodeKey, value] of Object.entries(seeded)) {
            if (value !== "") {
                values[nodeKey as PublicationFormAnswerKey] = value;
            }
        }
    }

    if (seed.concessionIdentification) {
        seedConcessionIdentification(
            values,
            repeatableInstances,
            seed.concessionIdentification,
        );
    }

    return { values, repeatableInstances };
}

function seedConcessionIdentification(
    values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number>,
    identification: ConcessionIdentificationSeedData,
): void {
    const scalars: Record<string, string | undefined> = {
        "awardDecision.number": identification.awardDecisionNumber,
        "awardDecision.date": identification.awardDecisionDate,
        "concessionSubject.shortDescription":
            identification.subjectShortDescription,
        "concessionSubject.mainCpvCode": identification.mainCpvCode,
        euFundedProject: identification.euFundedProject,
        "euFundedProject.info": identification.euProjectInformation,
    };

    for (const [nodeId, value] of Object.entries(scalars)) {
        const cleaned = clean(value);
        if (cleaned !== "") {
            values[answerKey(nodeId)] = cleaned;
        }
    }

    const additionalCpvCodes = (identification.additionalCpvCodes ?? [])
        .map((code) => code.trim())
        .filter((code) => code !== "");

    if (additionalCpvCodes.length === 0) {
        return;
    }

    repeatableInstances[
        repeatableInstanceKey(
            "concessionSubject.additionalCpvCodes",
            rootInstancePath,
        )
    ] = additionalCpvCodes.length;
    additionalCpvCodes.forEach((code, index) => {
        values[
            answerKey(
                "concessionSubject.additionalCpvCodes.code",
                `${rootInstancePath}.${index}`,
            )
        ] = code;
    });
}

// The answers the app owns for the life of the draft, and therefore the ones the
// editor locks. They are exactly the concedent-managed map: a field a later
// profile edit re-applies must not also be typed into, or the author's answer is
// silently discarded the next time the concedent's profile changes.
export function buildConcessionAmendmentNoticeReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return Object.keys(
        buildConcessionAmendmentNoticeConcedentOrganizationValues({ name: "" }),
    ) as PublicationFormAnswerKey[];
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
