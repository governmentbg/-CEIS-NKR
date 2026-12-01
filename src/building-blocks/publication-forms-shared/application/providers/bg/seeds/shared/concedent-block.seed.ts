import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
} from "../../../../../domain";
import { answerKey } from "../../../../../domain";

// The review body is fixed by law (чл. 197 ЗК): every concession notice is
// appealed to the same authority, so it is seeded as constants rather than
// asked of the author, exactly as the eForms CN-19 seed does. Shared by every
// Bulgarian notice that names it, so the forms cannot drift apart on КЗК's
// address.
export const reviewBodyConstants: Readonly<Record<string, string>> = {
    "reviewInformation.reviewBody.name": "Комисия за защита на конкуренцията",
    "reviewInformation.reviewBody.country": "България",
    "reviewInformation.reviewBody.postalCode": "1000",
    "reviewInformation.reviewBody.settlement": "София",
    "reviewInformation.reviewBody.streetAddress": "бул. Витоша № 18",
    "reviewInformation.reviewBody.website": "https://www.cpc.bg",
    "reviewInformation.reviewBody.email": "cpcadmin@cpc.bg",
    "reviewInformation.reviewBody.phone": "+359 2 935 6222",
    "reviewInformation.reviewBody.fax": "+359 2 980 7315",
};

// The complete map of answers the concedent profile owns in the grantor block
// the procedure notices share (bgp001's Section I): the grantor's address and
// contact block, and the name of the service handling additional information —
// a standing unit of the concedent, not something restated per concession. A
// blank profile field maps to "" so a later profile sync can clear an answer an
// earlier profile value seeded; the initial seed simply skips blanks.
//
// `grantor.type` is deliberately absent: it is a form binding resolved from the
// procedure, because a joint concession's grantor is the agreement rather than
// the conducting concedent's own type, and re-applying this map on every profile
// edit would revert such a notice to minister or mayor.
export function buildConcedentBlockOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("additionalInformationOffice.name")]: clean(
            organization.touchPoint?.serviceName,
        ),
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

// Where enquiries about this concession are received, on the other hand, is the
// author's to set: the form itself offers the grantor's address or a different
// one (1.3.2), so the service contact's address is only a starting point. Seeded
// once at creation, left editable, and deliberately not part of the managed map
// above, which a later profile edit re-applies and would otherwise silently
// discard the author's answer.
export function buildAdditionalInformationOfficeAddressValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    const serviceContact = organization.touchPoint;

    return {
        [answerKey("additionalInformationOffice.address.settlement")]: clean(
            serviceContact?.settlementId,
        ),
        [answerKey("additionalInformationOffice.address.nutsCode")]: clean(
            serviceContact?.nutsCode,
        ),
        [answerKey("additionalInformationOffice.address.postalCode")]: clean(
            serviceContact?.postCode,
        ),
        [answerKey("additionalInformationOffice.address.streetAddress")]: clean(
            serviceContact?.streetAddress,
        ),
        [answerKey("additionalInformationOffice.email")]: clean(
            serviceContact?.email,
        ),
        [answerKey("additionalInformationOffice.website")]: clean(
            serviceContact?.websiteUrl,
        ),
        [answerKey("additionalInformationOffice.phone")]: clean(
            serviceContact?.phoneNumber,
        ),
        [answerKey("additionalInformationOffice.fax")]: clean(
            serviceContact?.faxNumber,
        ),
    };
}

export function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
