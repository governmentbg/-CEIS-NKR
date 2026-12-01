import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey, repeatableInstanceKey } from "../../../../domain";
import {
    can32Identifier,
    can32InstancePath,
    can32StructuralInstanceCounts,
    eformsIdentityNodeId,
} from "../subtypes/can-32.rows";

const {
    concedentOrganization: concedentOrganizationInstancePath,
    concedentTouchPoint: concedentTouchPointInstancePath,
    reviewBodyOrganization: reviewBodyOrganizationInstancePath,
    winnerOrganization: winnerOrganizationInstancePath,
    buyer: buyerInstancePath,
    lot: lotInstancePath,
    tenderingParty: tenderingPartyInstancePath,
    tenderer: tendererInstancePath,
    settledContract: settledContractInstancePath,
    settledContractTenderReference: settledContractTenderReferenceInstancePath,
    lotTender: lotTenderInstancePath,
    lotResult: lotResultInstancePath,
    lotResultTenderReference: lotResultTenderReferenceInstancePath,
    lotResultContractReference: lotResultContractReferenceInstancePath,
} = can32InstancePath;

const {
    concedentOrganization: concedentOrganizationId,
    concedentTouchPoint: concedentTouchPointId,
    reviewBodyOrganization: reviewBodyOrganizationId,
    winnerOrganization: winnerOrganizationId,
    lot: lotId,
    tenderingParty: tenderingPartyId,
    settledContract: settledContractId,
    lotTender: lotTenderId,
} = can32Identifier;

// TED requires a reference for the tender it awards (BT-3201), but the field is
// gated on the tender's technical id, which the app synthesizes at serialization
// and never renders — so no author can reach it. A concession is awarded on a
// single accepted offer, so the reference is fixed here instead.
const lotTenderReference = "TENDER-0001";

const organizationInstanceCount =
    can32StructuralInstanceCounts["GR-Organisations"];

const reviewBodyConstants: Record<string, string> = {
    "BT-500-Organization-Company": "Комисия за защита на конкуренцията",
    "BT-513-Organization-Company": "София",
    "BT-512-Organization-Company": "1000",
    "BT-514-Organization-Company": "BGR",
    "BT-506-Organization-Company": "cpcadmin@cpc.bg",
    "BT-503-Organization-Company": "+359 2 935 6222",
    "BT-739-Organization-Company": "+359 2 980 7315",
    "BT-505-Organization-Company": "https://www.cpc.bg",
};

// The complete map of concedent-organization answers the profile manages, as on
// the concession notice: the company block from the concedent contact details
// and the touchpoint block from the service contact details. A blank profile
// field maps to "" so the draft sync can clear an answer a previous profile
// value seeded; the initial seed simply skips blanks.
export function buildCan32ConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    const touchPoint = organization.touchPoint;
    const touchPointValues: Record<PublicationFormAnswerKey, string> = {
        [touchPointKey("BT-500-Organization-TouchPoint")]: clean(
            touchPoint?.serviceName,
        ),
        [touchPointKey("BT-512-Organization-TouchPoint")]: clean(
            touchPoint?.postCode,
        ),
        [touchPointKey("BT-506-Organization-TouchPoint")]: clean(
            touchPoint?.email,
        ),
        [touchPointKey("BT-503-Organization-TouchPoint")]: clean(
            touchPoint?.phoneNumber,
        ),
    };
    const hasTouchPoint = Object.values(touchPointValues).some(
        (value) => value !== "",
    );

    // The touch point's own identifier belongs to its block: seeding it for a
    // profile that holds no service contact would emit a TouchPoint carrying
    // nothing but an id, which no contact-point role references — the notice TED
    // rule BR-OPT-00201 rejects.
    touchPointValues[touchPointKey(eformsIdentityNodeId.touchPoint)] =
        hasTouchPoint ? concedentTouchPointId : "";

    return {
        [concedentKey("BT-500-Organization-Company")]: clean(organization.name),
        [concedentKey("BT-505-Organization-Company")]: clean(
            organization.websiteUrl,
        ),
        [concedentKey("BT-510(a)-Organization-Company")]: clean(
            organization.streetAddress,
        ),
        [concedentKey("BT-513-Organization-Company")]: clean(
            organization.cityName,
        ),
        [concedentKey("BT-512-Organization-Company")]: clean(
            organization.postCode,
        ),
        [concedentKey("BT-514-Organization-Company")]: "BGR",
        [concedentKey("BT-506-Organization-Company")]: clean(
            organization.email,
        ),
        [concedentKey("BT-503-Organization-Company")]: clean(
            organization.phoneNumber,
        ),
        [concedentKey("BT-739-Organization-Company")]: clean(
            organization.faxNumber,
        ),
        ...touchPointValues,
        // TED rule BR-OPT-00201 rejects a notice whose touch point is not
        // referenced by any contact-point role, so the additional-information
        // provider points at the touch point whenever one exists.
        [answerKey("OPT-301-Lot-AddInfo", lotInstancePath)]: hasTouchPoint
            ? concedentTouchPointId
            : concedentOrganizationId,
    };
}

export function buildCan32InitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const [nodeId, constant] of Object.entries(reviewBodyConstants)) {
        values[answerKey(nodeId, reviewBodyOrganizationInstancePath)] =
            constant;
    }

    values[answerKey("OPT-300-Procedure-Buyer", buyerInstancePath)] =
        concedentOrganizationId;
    values[answerKey("BT-11-Procedure-Buyer", buyerInstancePath)] = "body-pl";
    values[answerKey("BT-740-Procedure-Buyer", buyerInstancePath)] = "cont-ent";

    values[answerKey("OPT-301-Lot-ReviewOrg", lotInstancePath)] =
        reviewBodyOrganizationId;
    values[answerKey("OPT-301-Lot-ReviewInfo", lotInstancePath)] =
        concedentOrganizationId;
    values[answerKey("OPT-301-Lot-AddInfo", lotInstancePath)] =
        concedentOrganizationId;

    // The result section's wiring: one tendering party made up of the
    // concessionaire, one settled contract for the tender it accepted, and one
    // lot result tying both back to the lot. Every reference here is a technical
    // identifier the app owns, so none of it is author-entered. The party has a
    // single member, so it names no leader: TED rule BR-OPT-00170 forbids the
    // flag then, and the subtype hides it and drops any value an older draft
    // still holds.
    values[answerKey("OPT-300-Tenderer", tendererInstancePath)] =
        winnerOrganizationId;
    values[
        answerKey(
            "BT-3202-Contract",
            settledContractTenderReferenceInstancePath,
        )
    ] = lotTenderId;
    values[answerKey("BT-3201-Tender", lotTenderInstancePath)] =
        lotTenderReference;
    values[answerKey("BT-13714-Tender", lotTenderInstancePath)] = lotId;
    values[answerKey("OPT-310-Tender", lotTenderInstancePath)] =
        tenderingPartyId;
    values[answerKey("BT-13713-LotResult", lotResultInstancePath)] = lotId;
    values[
        answerKey("OPT-320-LotResult", lotResultTenderReferenceInstancePath)
    ] = lotTenderId;
    values[
        answerKey("OPT-315-LotResult", lotResultContractReferenceInstancePath)
    ] = settledContractId;

    // The identifiers every reference above points at, stored on the rows they
    // identify rather than left to be derived from a row's position.
    values[
        answerKey(
            eformsIdentityNodeId.organization,
            concedentOrganizationInstancePath,
        )
    ] = concedentOrganizationId;
    values[
        answerKey(
            eformsIdentityNodeId.organization,
            reviewBodyOrganizationInstancePath,
        )
    ] = reviewBodyOrganizationId;
    values[
        answerKey(
            eformsIdentityNodeId.organization,
            winnerOrganizationInstancePath,
        )
    ] = winnerOrganizationId;
    values[answerKey(eformsIdentityNodeId.lot, lotInstancePath)] = lotId;
    values[
        answerKey(
            eformsIdentityNodeId.tenderingParty,
            tenderingPartyInstancePath,
        )
    ] = tenderingPartyId;
    values[
        answerKey(
            eformsIdentityNodeId.settledContract,
            settledContractInstancePath,
        )
    ] = settledContractId;
    values[answerKey(eformsIdentityNodeId.lotTender, lotTenderInstancePath)] =
        lotTenderId;

    if (seed.concedentOrganization) {
        const concedentValues = buildCan32ConcedentOrganizationValues(
            seed.concedentOrganization,
        );
        for (const [nodeKey, value] of Object.entries(concedentValues)) {
            if (value !== "") {
                values[nodeKey as PublicationFormAnswerKey] = value;
            }
        }
    }

    return {
        values,
        repeatableInstances: {
            [repeatableInstanceKey("GR-Organisations", "0")]:
                organizationInstanceCount,
        },
    };
}

// Every answer this seed prefills is owned by the app: the concedent
// organisation profile, the fixed review body, the buyer and review references,
// and the result section's technical wiring. The editor renders all of them
// read-only so the app stays the single source of truth for the data it owns —
// bound answers are locked by the read-only overlay itself and are not repeated
// here. The lock is per answer key, so the same node stays editable in a row the
// app does not fill: only the winner organisation's name comes from the
// register, and its address remains the author's to enter.
export function buildCan32ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const seededKeys = [
        ...Object.keys(buildCan32ConcedentOrganizationValues({ name: "" })),
        ...Object.keys(buildCan32InitialAnswers({}).values),
    ] as PublicationFormAnswerKey[];

    return [...new Set(seededKeys)];
}

function concedentKey(nodeId: string): PublicationFormAnswerKey {
    return answerKey(nodeId, concedentOrganizationInstancePath);
}

function touchPointKey(nodeId: string): PublicationFormAnswerKey {
    return answerKey(nodeId, concedentTouchPointInstancePath);
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
