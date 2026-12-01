import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey, repeatableInstanceKey } from "../../../../domain";
import { eformsIdentityNodeId } from "../subtypes/can-32.rows";
import {
    cn19Identifier,
    cn19InstancePath,
    cn19StructuralInstanceCounts,
} from "../subtypes/cn-19.rows";

const {
    concedentOrganization: concedentOrganizationInstancePath,
    concedentTouchPoint: concedentTouchPointInstancePath,
    reviewBodyOrganization: reviewBodyOrganizationInstancePath,
    buyer: buyerInstancePath,
    lot: lotInstancePath,
} = cn19InstancePath;

const {
    concedentOrganization: concedentOrganizationId,
    concedentTouchPoint: concedentTouchPointId,
    reviewBodyOrganization: reviewBodyOrganizationId,
} = cn19Identifier;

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

// The complete map of concedent-organization answers the profile manages: the
// company block sourced from the concedent contact details and the touchpoint
// block sourced from the service contact details. A blank profile field maps
// to "" so the draft sync can clear the answer a previous profile value
// seeded; the initial seed simply skips blanks.
export function buildCn19ConcedentOrganizationValues(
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

export function buildCn19InitialAnswers(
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

    // The identifiers the references above point at, stored on the rows they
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
    values[answerKey(eformsIdentityNodeId.lot, lotInstancePath)] =
        cn19Identifier.lot;

    if (seed.concedentOrganization) {
        const concedentValues = buildCn19ConcedentOrganizationValues(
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
                cn19StructuralInstanceCounts["GR-Organisations"],
        },
    };
}

// Every answer the CN-19 seed prefills is owned by the app: the concedent
// organisation profile, the fixed review body, and the buyer/review references.
// The editor renders all of them read-only so the app stays the single source of
// truth for the data it owns. The lock is per answer key, so a node the seed
// fills for the concedent (0.0) but not for another organisation stays editable
// there.
export function buildCn19ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const seededKeys = [
        ...Object.keys(buildCn19ConcedentOrganizationValues({ name: "" })),
        ...Object.keys(buildCn19InitialAnswers({}).values),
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
